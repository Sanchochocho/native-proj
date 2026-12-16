import { getDatabase } from '../database/connection';
import {
  advanceQuest, buildPeriodQuests, COMPLETED_VISIBLE_MS, describeQuest, QUEST_PERIOD_MS, QUEST_TYPES,
} from '../quests/catalog';
import { MOOD_GAMES_PER_DAY } from '../utils/constants';
import { getLocalDate } from '../utils/date';
import { evaluateAchievements } from './AchievementService';
import { getClubLevel } from './ProgressService';
import { applyQuestReward } from './RewardService';

const iso = (ms) => new Date(ms).toISOString();

// What the player can do right now, so a new period never asks for something
// impossible (a full team, nothing to equip, all care already given today).
async function loadQuestContext(db) {
  const today = getLocalDate();
  const members = await db.getAllAsync(
    `SELECT mc.* FROM members m LEFT JOIN member_care mc ON mc.member_id = m.id WHERE m.is_unlocked = 1`
  );
  const club = await db.getFirstAsync('SELECT total_xp FROM club_state WHERE id = 1');
  const { count: membersLeft } = await db.getFirstAsync('SELECT COUNT(*) AS count FROM members WHERE is_unlocked = 0');
  const { count: ownedItems } = await db.getFirstAsync('SELECT COUNT(*) AS count FROM inventory');
  const newItems = await db.getFirstAsync(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN required_level <= ? THEN 1 ELSE 0 END) AS buyable
     FROM items WHERE is_active = 1 AND id NOT IN (SELECT item_id FROM inventory)`,
    getClubLevel(club?.total_xp || 0)
  );
  const checkin = await db.getFirstAsync('SELECT local_date FROM club_checkins WHERE local_date = ?', today);
  return {
    canFeed: members.some((care) => care.last_fed_date !== today),
    canRest: members.some((care) => care.last_rested_date !== today),
    canPlay: members.some((care) => care.last_played_date !== today),
    canMoodGame: members.some((care) => (care.mood ?? 0) < 100
      && (care.mood_games_date !== today || care.mood_games_played < MOOD_GAMES_PER_DAY)),
    canCheckIn: !checkin,
    membersLeft,
    ownedItems,
    canGetItem: newItems.buyable > 0 || (newItems.total > 0 && membersLeft > 0),
  };
}

// Starts a new daily / weekly set when the previous one has run out. Periods
// follow each other without gaps (24 h / 168 h from the first set), no matter
// when the app is opened. Must be called inside a transaction.
async function rollQuestPeriods(db, nowMs) {
  let context = null;
  for (const type of QUEST_TYPES) {
    const length = QUEST_PERIOD_MS[type];
    // A set that ends more than two periods ahead means the device clock was
    // moved back: drop it, otherwise the missions would freeze.
    await db.runAsync('DELETE FROM quests WHERE quest_type = ? AND expires_at > ?', type, iso(nowMs + 2 * length));
    const last = await db.getFirstAsync(
      'SELECT expires_at FROM quests WHERE quest_type = ? ORDER BY expires_at DESC LIMIT 1', type
    );
    const lastEnd = last ? Date.parse(last.expires_at) : null;
    if (lastEnd !== null && lastEnd > nowMs) continue;

    const start = lastEnd === null ? nowMs : lastEnd + Math.floor((nowMs - lastEnd) / length) * length;
    const previous = last
      ? await db.getAllAsync('SELECT code FROM quests WHERE quest_type = ? AND expires_at = ?', type, last.expires_at)
      : [];
    context = context || await loadQuestContext(db);
    const quests = buildPeriodQuests(type, context, Math.floor(start / length), previous.map((row) => row.code));
    for (const quest of quests) {
      await db.runAsync(
        `INSERT INTO quests (quest_type, slot, code, params, target, reward_xp, reward_coins, starts_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        type, quest.slot, quest.code, JSON.stringify(quest.params), quest.target, quest.xp, quest.coins,
        iso(start), iso(start + length)
      );
    }
    // Keep only the new set and what was completed during the last 24 hours.
    await db.runAsync(
      "DELETE FROM quests WHERE quest_type = ? AND expires_at <= ? AND (status = 'active' OR completed_at <= ?)",
      type, iso(start), iso(nowMs - COMPLETED_VISIBLE_MS)
    );
  }
}

export async function ensureQuests() {
  const db = getDatabase();
  await db.withTransactionAsync(() => rollQuestPeriods(db, Date.now()));
}

export async function loadQuests(db = getDatabase()) {
  const rows = await db.getAllAsync('SELECT * FROM quests ORDER BY quest_type, id');
  return rows.map(describeQuest).filter(Boolean);
}

async function applyEvent(db, event, nowMs) {
  const rows = await db.getAllAsync(
    "SELECT * FROM quests WHERE status = 'active' AND expires_at > ? ORDER BY id", iso(nowMs)
  );
  const completed = [];
  for (const quest of rows.map(describeQuest).filter(Boolean)) {
    const next = advanceQuest(quest, event);
    if (!next) continue;
    const done = next.progress >= quest.target;
    await db.runAsync(
      'UPDATE quests SET progress = ?, seen = ?, status = ?, completed_at = ? WHERE id = ?',
      next.progress, JSON.stringify(next.seen), done ? 'completed' : 'active', done ? iso(nowMs) : null, quest.id
    );
    if (done) {
      await applyQuestReward(db, quest);
      completed.push(quest);
    }
  }
  return completed;
}

// Tells the missions what the player has just done. Called by the services at
// the end of their own transaction, so progress and rewards are saved together
// with the action itself. Returns the missions this action completed.
export async function trackQuestEvent(db, event) {
  const nowMs = Date.now();
  await rollQuestPeriods(db, nowMs);
  const before = await db.getFirstAsync('SELECT total_xp FROM club_state WHERE id = 1');
  const completed = await applyEvent(db, event, nowMs);
  const dailyDone = completed.filter((quest) => quest.quest_type === 'daily').length;
  if (dailyDone) completed.push(...await applyEvent(db, { type: 'daily_done', amount: dailyDone }, nowMs));
  if (!completed.length) return { completed: [], levelUp: null, newlyUnlocked: [] };

  const after = await db.getFirstAsync('SELECT total_xp FROM club_state WHERE id = 1');
  const level = getClubLevel(after?.total_xp || 0);
  return {
    completed: completed.map(({ id, title, icon, quest_type: type, reward_xp: xp, reward_coins: coins }) => ({ id, title, icon, type, xp, coins })),
    levelUp: level > getClubLevel(before?.total_xp || 0) ? level : null,
    newlyUnlocked: await evaluateAchievements(db),
  };
}
