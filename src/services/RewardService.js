import { getIsoNow, getLocalDate } from '../utils/date';

export const QUEST_BOND = 5;

// Вызывается только внутри SQLite-транзакции завершения задания.
export async function applyQuestReward(db, quest) {
  const now = getIsoNow();
  await db.runAsync(
    `UPDATE club_state SET total_xp = total_xp + ?, coins = coins + ?,
     total_completed_quests = total_completed_quests + 1, updated_at = ? WHERE id = 1`,
    quest.reward_xp, quest.reward_coins, now
  );
  await db.runAsync(
    'UPDATE members SET bond_points = bond_points + ? WHERE id = (SELECT selected_member_id FROM app_profile WHERE id = 1)',
    QUEST_BOND
  );
  await db.runAsync(
    `INSERT INTO daily_activity (local_date, completed_count) VALUES (?, 1)
     ON CONFLICT(local_date) DO UPDATE SET completed_count = completed_count + 1`, getLocalDate()
  );
  await db.runAsync(
    'INSERT INTO transactions (type, amount, description, related_id, created_at) VALUES (\'reward\', ?, ?, ?, ?)',
    quest.reward_coins, `Миссия «${quest.title}»: +${quest.reward_xp} XP`, String(quest.id), now
  );
}
