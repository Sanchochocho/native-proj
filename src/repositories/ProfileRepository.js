import { getDatabase } from '../database/connection';
import { getIsoNow, getLocalDate } from '../utils/date';
import { DAILY_QUEST_COUNT, QUEST_TEMPLATES } from '../utils/constants';

export async function getProfile() {
  return getDatabase().getFirstAsync('SELECT * FROM app_profile WHERE id = 1');
}

export async function createProfile(nickname, selectedMemberId) {
  const db = getDatabase();
  const now = getIsoNow();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT OR REPLACE INTO app_profile (id, nickname, selected_member_id, created_at) VALUES (1, ?, ?, ?)',
      nickname.trim() || 'Player', selectedMemberId, now
    );
    // 50 starter coins are a small demo allowance so the first shop interaction is possible.
    await db.runAsync('UPDATE members SET is_unlocked = CASE WHEN id = ? THEN 1 ELSE 0 END', selectedMemberId);
    await db.runAsync(
      'INSERT OR REPLACE INTO club_state (id, total_xp, coins, total_completed_quests, updated_at) VALUES (1, 0, 50, 0, ?)', now
    );
    const defaults = [
      ['sound', 'true'], ['reducedAnimations', 'false'], ['reminders', 'false']
    ];
    for (const [key, value] of defaults) {
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', key, value);
    }
  });
  await ensureDailyQuests(selectedMemberId);
}

export async function updateNickname(nickname) {
  await getDatabase().runAsync('UPDATE app_profile SET nickname = ? WHERE id = 1', nickname.trim() || 'Player');
}

export async function setDefaultMember(memberId) {
  const db = getDatabase();
  const member = await db.getFirstAsync('SELECT is_unlocked FROM members WHERE id = ?', memberId);
  if (!member?.is_unlocked) throw new Error('Сначала открой эту участницу, чтобы выбрать её фокус-персонажем.');
  await db.runAsync('UPDATE app_profile SET selected_member_id = ? WHERE id = 1', memberId);
}

export async function ensureDailyQuests(defaultMemberId) {
  const db = getDatabase();
  const today = getLocalDate();
  await db.runAsync(
    `UPDATE quests SET status = 'expired'
     WHERE quest_type = 'daily' AND status = 'active' AND local_date < ?`, today
  );
  await db.runAsync(
    `DELETE FROM quest_focus_sessions
     WHERE quest_id IN (SELECT id FROM quests WHERE status != 'active')`
  );
  const [year, month, day] = today.split('-').map(Number);
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  const existing = await db.getAllAsync(
    `SELECT title FROM quests WHERE quest_type = 'daily' AND local_date = ?`, today
  );
  if (existing.length >= DAILY_QUEST_COUNT) return;

  let questCount = existing.length;
  const existingTitles = new Set(existing.map((quest) => quest.title));
  const templates = getDailyTemplates(dayNumber);
  for (const quest of templates) {
    if (existingTitles.has(quest.title)) continue;
    const reward = rewardFor(quest.difficulty);
    await db.runAsync(
      `INSERT INTO quests (title, description, category, difficulty, quest_type, status,
        reward_xp, reward_coins, focus_member_id, local_date, created_at)
       VALUES (?, ?, ?, ?, 'daily', 'active', ?, ?, ?, ?, ?)`,
      quest.title, quest.description, quest.category, quest.difficulty,
      reward.xp, reward.coins, defaultMemberId || 'yui', today, getIsoNow()
    );
    existingTitles.add(quest.title);
    questCount += 1;
    if (questCount >= DAILY_QUEST_COUNT) return;
  }
}

function getDailyTemplates(dayNumber) {
  const start = (dayNumber * 7) % QUEST_TEMPLATES.length;
  const ordered = Array.from({ length: QUEST_TEMPLATES.length }, (_, index) => (
    QUEST_TEMPLATES[(start + index) % QUEST_TEMPLATES.length]
  ));
  const chosen = [];
  const categoryCounts = new Map();
  let hardCount = 0;

  const add = (quest) => {
    const categoryCount = categoryCounts.get(quest.category) || 0;
    if (categoryCount >= 2 || (quest.difficulty === 'Hard' && hardCount >= 2)) return false;
    chosen.push(quest);
    categoryCounts.set(quest.category, categoryCount + 1);
    if (quest.difficulty === 'Hard') hardCount += 1;
    return true;
  };

  for (const quest of ordered) {
    if (!categoryCounts.has(quest.category)) add(quest);
    if (chosen.length >= DAILY_QUEST_COUNT) return chosen;
  }
  for (const quest of ordered) {
    if (chosen.includes(quest)) continue;
    add(quest);
    if (chosen.length >= DAILY_QUEST_COUNT) return chosen;
  }
  return chosen;
}

function rewardFor(difficulty) {
  if (difficulty === 'Easy') return { xp: 20, coins: 10 };
  if (difficulty === 'Hard') return { xp: 50, coins: 25 };
  return { xp: 35, coins: 15 };
}
