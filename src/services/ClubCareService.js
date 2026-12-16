import { getDatabase } from '../database/connection';
import { CARE_FOODS, MOOD_GAMES, MOOD_GAMES_PER_DAY } from '../utils/constants';
import { getIsoNow, getLocalDate } from '../utils/date';
import { evaluateAchievements } from './AchievementService';
import { trackQuestEvent } from './QuestService';

const INITIAL_NEED = 75;
const CHECKIN_COINS = 5;
const STARTER_ONIGIRI = 2;
const HUNGER_STEP_MS = 90 * 60 * 1000;
const ENERGY_STEP_MS = 2 * 60 * 60 * 1000;
const MOOD_STEP_MS = 3 * 60 * 60 * 1000;

function clampNeed(value) {
  return Math.max(0, Math.min(100, value));
}

function decay(value, lastUpdatedAt, nowMs, stepMs) {
  const lastMs = Date.parse(lastUpdatedAt);
  if (!Number.isFinite(lastMs) || lastMs > nowMs) {
    return { value, updatedAt: new Date(nowMs).toISOString(), changed: true };
  }
  const steps = Math.floor((nowMs - lastMs) / stepMs);
  if (steps < 1) return { value, updatedAt: lastUpdatedAt, changed: false };
  return {
    value: clampNeed(value - steps),
    updatedAt: new Date(lastMs + (steps * stepMs)).toISOString(),
    changed: true,
  };
}

async function ensureCareRows(db, now) {
  const members = await db.getAllAsync('SELECT id FROM members WHERE is_unlocked = 1');
  for (const member of members) {
    await db.runAsync(
      `INSERT OR IGNORE INTO member_care
       (member_id, hunger, energy, mood, hunger_updated_at, energy_updated_at, mood_updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      member.id, INITIAL_NEED, INITIAL_NEED, INITIAL_NEED, now, now, now
    );
  }
}

async function ensureFoodRows(db) {
  for (const food of CARE_FOODS) {
    await db.runAsync(
      'INSERT OR IGNORE INTO care_food_stock (food_id, quantity) VALUES (?, ?)',
      food.id, food.initialStock
    );
  }
}

async function refreshNeeds(db, now) {
  const nowMs = Date.parse(now);
  const rows = await db.getAllAsync('SELECT * FROM member_care');
  for (const row of rows) {
    const hunger = decay(row.hunger, row.hunger_updated_at, nowMs, HUNGER_STEP_MS);
    const energy = decay(row.energy, row.energy_updated_at, nowMs, ENERGY_STEP_MS);
    const mood = decay(row.mood, row.mood_updated_at, nowMs, MOOD_STEP_MS);
    if (hunger.changed || energy.changed || mood.changed) {
      await db.runAsync(
        `UPDATE member_care SET hunger = ?, energy = ?, mood = ?,
         hunger_updated_at = ?, energy_updated_at = ?, mood_updated_at = ? WHERE member_id = ?`,
        hunger.value, energy.value, mood.value,
        hunger.updatedAt, energy.updatedAt, mood.updatedAt, row.member_id
      );
    }
  }
}

export async function loadMemberCare(db = getDatabase()) {
  const now = getIsoNow();
  await ensureCareRows(db, now);
  await ensureFoodRows(db);
  await refreshNeeds(db, now);
  const care = await db.getAllAsync(
    `SELECT mc.*, m.is_unlocked FROM member_care mc
     JOIN members m ON m.id = mc.member_id ORDER BY m.rowid`
  );
  const today = getLocalDate();
  const visit = await db.getFirstAsync('SELECT local_date FROM club_checkins WHERE local_date = ?', today);
  const foodStock = await db.getAllAsync('SELECT * FROM care_food_stock ORDER BY food_id');
  return { care, dailyCheckinClaimed: Boolean(visit), foodStock };
}

export async function purchaseCareFood(foodId, quantity = 1) {
  const food = CARE_FOODS.find((entry) => entry.id === foodId);
  const count = Math.max(1, Math.min(20, Math.floor(Number(quantity) || 1)));
  if (!food) throw new Error('Этой еды нет в клубном магазине.');
  const totalPrice = food.price * count;
  const db = getDatabase();
  const now = getIsoNow();
  let result;

  await db.withTransactionAsync(async () => {
    await ensureFoodRows(db);
    const club = await db.getFirstAsync('SELECT coins FROM club_state WHERE id = 1');
    if ((club?.coins || 0) < totalPrice) throw new Error(`Не хватает ${totalPrice - (club?.coins || 0)} монет.`);
    await db.runAsync('UPDATE club_state SET coins = coins - ?, updated_at = ? WHERE id = 1', totalPrice, now);
    await db.runAsync(
      'UPDATE care_food_stock SET quantity = quantity + ? WHERE food_id = ?',
      count, foodId
    );
    await db.runAsync(
      `INSERT INTO transactions (type, amount, description, related_id, created_at)
       VALUES ('care_food_purchase', ?, ?, ?, ?)`,
      -totalPrice, `Запас еды: ${food.name} ×${count}`, foodId, now
    );
    const stock = await db.getFirstAsync('SELECT quantity FROM care_food_stock WHERE food_id = ?', foodId);
    const missions = await trackQuestEvent(db, { type: 'food_bought', amount: count });
    result = { food, quantity: count, stock: stock?.quantity || count, spent: totalPrice, missions };
  });
  return result;
}

export async function claimDailyClubVisit() {
  const db = getDatabase();
  const today = getLocalDate();
  const now = getIsoNow();
  let result;

  await db.withTransactionAsync(async () => {
    await ensureCareRows(db, now);
    await refreshNeeds(db, now);
    const alreadyClaimed = await db.getFirstAsync('SELECT local_date FROM club_checkins WHERE local_date = ?', today);
    if (alreadyClaimed) throw new Error('Ты уже отметилась в клубе сегодня. Загляни снова завтра!');

    await db.runAsync('UPDATE club_state SET coins = coins + ?, updated_at = ? WHERE id = 1', CHECKIN_COINS, now);
    await db.runAsync(
      'INSERT INTO club_checkins (local_date, claimed_at, coins_awarded) VALUES (?, ?, ?)',
      today, now, CHECKIN_COINS
    );
    await db.runAsync(
      `UPDATE member_care SET mood = MIN(100, mood + 5), mood_updated_at = ?
       WHERE member_id IN (SELECT id FROM members WHERE is_unlocked = 1)`, now
    );
    await db.runAsync(
      `INSERT INTO transactions (type, amount, description, related_id, created_at)
       VALUES ('club_checkin', ?, 'Ежедневное посещение клуба', ?, ?)`,
      CHECKIN_COINS, today, now
    );
    result = { coins: CHECKIN_COINS, missions: await trackQuestEvent(db, { type: 'checkin' }) };
  });
  return result;
}

export async function finishMemberMoodGame(memberId, gameId, score, maxScore) {
  const game = MOOD_GAMES.find((entry) => entry.id === gameId);
  if (!game) throw new Error('Эта игра недоступна.');
  const safeMax = Math.max(1, Math.floor(Number(maxScore) || 1));
  const safeScore = Math.max(0, Math.min(safeMax, Math.floor(Number(score) || 0)));
  const db = getDatabase();
  const today = getLocalDate();
  const now = getIsoNow();
  let result;

  await db.withTransactionAsync(async () => {
    await ensureCareRows(db, now);
    await refreshNeeds(db, now);
    const member = await db.getFirstAsync('SELECT is_unlocked FROM members WHERE id = ?', memberId);
    if (!member || !member.is_unlocked) throw new Error('Сначала пригласи участницу в клуб.');
    const care = await db.getFirstAsync('SELECT * FROM member_care WHERE member_id = ?', memberId);
    if (care.mood >= 100) throw new Error('У неё и так отличное настроение. Можно возвращаться к играм позже.');
    const playedToday = care.mood_games_date === today ? care.mood_games_played : 0;
    if (playedToday >= MOOD_GAMES_PER_DAY) throw new Error('На сегодня игры для настроения закончились. Загляни завтра!');

    const moodAdded = Math.max(8, Math.round((safeScore / safeMax) * 25));
    const mood = Math.min(100, care.mood + moodAdded);
    const actualGain = mood - care.mood;
    const newPlayedToday = playedToday + 1;
    await db.runAsync(
      `UPDATE member_care SET mood = ?, mood_updated_at = ?, mood_games_played = ?, mood_games_date = ?
       WHERE member_id = ?`,
      mood, now, newPlayedToday, today, memberId
    );
    result = {
      gameId,
      score: safeScore,
      maxScore: safeMax,
      mood,
      moodGain: actualGain,
      playsLeft: Math.max(0, MOOD_GAMES_PER_DAY - newPlayedToday),
      missions: await trackQuestEvent(db, { type: 'mood_game' }),
    };
  });
  return result;
}

export async function performMemberCare(memberId, action, foodId = null) {
  if (!['feed', 'rest', 'play'].includes(action)) throw new Error('Неизвестное действие ухода.');
  const db = getDatabase();
  const today = getLocalDate();
  const now = getIsoNow();
  let result;

  await db.withTransactionAsync(async () => {
    await ensureCareRows(db, now);
    await refreshNeeds(db, now);
    const member = await db.getFirstAsync('SELECT is_unlocked FROM members WHERE id = ?', memberId);
    if (!member || !member.is_unlocked) throw new Error('Ухаживать можно только за участницей клуба.');
    const care = await db.getFirstAsync('SELECT * FROM member_care WHERE member_id = ?', memberId);

    if (action === 'feed') {
      if (care.last_fed_date === today) throw new Error('Сегодня у неё уже был перекус.');
      const food = CARE_FOODS.find((entry) => entry.id === foodId);
      if (!food) throw new Error('Выбери еду из клубного запаса.');
      const stock = await db.getFirstAsync('SELECT quantity FROM care_food_stock WHERE food_id = ?', foodId);
      if (!stock || stock.quantity < 1) throw new Error('Эта еда закончилась. Загляни в магазин клуба.');
      await db.runAsync('UPDATE care_food_stock SET quantity = quantity - 1 WHERE food_id = ? AND quantity > 0', foodId);
      await db.runAsync(
        `UPDATE member_care SET hunger = MIN(100, hunger + ?),
         hunger_updated_at = ?, last_fed_date = ? WHERE member_id = ?`,
        food.hunger, now, today, memberId
      );
      result = { message: `${food.name} съедено — сытость восстановлена!`, action, food };
    } else if (action === 'rest') {
      if (care.last_rested_date === today) throw new Error('Сегодня она уже отдыхала.');
      await db.runAsync(
        `UPDATE member_care SET energy = MIN(100, energy + 35), mood = MIN(100, mood + 5),
         energy_updated_at = ?, mood_updated_at = ?, last_rested_date = ? WHERE member_id = ?`,
        now, now, today, memberId
      );
      result = { message: 'Хороший отдых — силы восстановлены.', action };
    } else {
      if (care.last_played_date === today) throw new Error('Сегодня вы уже провели время вместе.');
      if (care.energy < 12) throw new Error('Она устала. Дай ей немного отдохнуть перед игрой.');
      if (care.hunger < 15) throw new Error('Она проголодалась. Покорми её, чтобы поиграть вместе.');
      await db.runAsync(
        `UPDATE member_care SET energy = energy - 12, hunger = MAX(0, hunger - 8),
         mood = MIN(100, mood + 25), energy_updated_at = ?, hunger_updated_at = ?,
         mood_updated_at = ?, last_played_date = ? WHERE member_id = ?`,
        now, now, now, today, memberId
      );
      await db.runAsync('UPDATE members SET bond_points = bond_points + 3 WHERE id = ?', memberId);
      result = { message: 'Вы отлично провели время! +3 очка дружбы.', action, bond: 3 };
    }
    result.newlyUnlocked = await evaluateAchievements(db);
    result.missions = await trackQuestEvent(db, { type: 'care', action });
  });
  return result;
}
