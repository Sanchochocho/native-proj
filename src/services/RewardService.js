import { getIsoNow, getLocalDate } from '../utils/date';
import { getClubLevel } from './ProgressService';
import { evaluateAchievements } from './AchievementService';
import { unlockMembersForLevel } from '../repositories/MemberRepository';

// Вызывается только внутри SQLite-транзакции завершения задания.
export async function applyQuestReward(db, quest) {
  const now = getIsoNow();
  const before = await db.getFirstAsync('SELECT total_xp FROM club_state WHERE id = 1');
  const oldLevel = getClubLevel(before?.total_xp || 0);
  const today = getLocalDate();

  await db.runAsync(
    `UPDATE club_state SET total_xp = total_xp + ?, coins = coins + ?,
     total_completed_quests = total_completed_quests + 1, updated_at = ? WHERE id = 1`,
    quest.reward_xp, quest.reward_coins, now
  );
  await db.runAsync('UPDATE members SET bond_points = bond_points + 5 WHERE id = ?', quest.focus_member_id);
  await db.runAsync(
    `INSERT INTO daily_activity (local_date, completed_count) VALUES (?, 1)
     ON CONFLICT(local_date) DO UPDATE SET completed_count = completed_count + 1`, today
  );
  await db.runAsync(
    'INSERT INTO transactions (type, amount, description, related_id, created_at) VALUES (\'reward\', ?, ?, ?, ?)',
    quest.reward_coins, `Награда за задание: +${quest.reward_xp} XP`, String(quest.id), now
  );

  const after = await db.getFirstAsync('SELECT total_xp FROM club_state WHERE id = 1');
  const newLevel = getClubLevel(after?.total_xp || 0);
  const newlyUnlocked = await evaluateAchievements(db);
  const newlyUnlockedMembers = await unlockMembersForLevel(db, newLevel);
  return {
    xp: quest.reward_xp,
    coins: quest.reward_coins,
    bond: 5,
    memberId: quest.focus_member_id,
    level: newLevel,
    levelUp: newLevel > oldLevel,
    newlyUnlocked,
    newlyUnlockedMembers,
  };
}

