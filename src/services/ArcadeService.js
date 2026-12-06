import { getDatabase } from '../database/connection';
import { getIsoNow, getLocalDate } from '../utils/date';
import { getClubLevel } from './ProgressService';
import { evaluateAchievements } from './AchievementService';
import { unlockMembersForLevel } from '../repositories/MemberRepository';

const DAILY_REWARDED_PLAYS = 3;

export async function rewardArcadeRun({ gameCode, score, maxScore, linkedQuestId = null }) {
  const db = getDatabase();
  const safeScore = Math.max(0, Math.min(Number(maxScore) || 0, Number(score) || 0));
  const safeMax = Math.max(1, Number(maxScore) || 1);
  const today = getLocalDate();
  let result;

  await db.withTransactionAsync(async () => {
    const sessions = await db.getFirstAsync(
      'SELECT COUNT(*) AS count FROM arcade_sessions WHERE local_date = ? AND (xp_awarded > 0 OR coins_awarded > 0)',
      today
    );
    const eligible = (sessions?.count || 0) < DAILY_REWARDED_PLAYS;
    const accuracy = safeScore / safeMax;
    const xp = eligible ? Math.round(4 + accuracy * 16) : 0;
    const coins = eligible ? Math.round(2 + accuracy * 10) : 0;
    const now = getIsoNow();

    if (xp > 0 || coins > 0) {
      await db.runAsync(
        'UPDATE club_state SET total_xp = total_xp + ?, coins = coins + ?, updated_at = ? WHERE id = 1',
        xp, coins, now
      );
      await db.runAsync(
        'INSERT INTO transactions (type, amount, description, related_id, created_at) VALUES (\'arcade_reward\', ?, ?, ?, ?)',
        coins, `Награда за мини-игру ${gameCode}: +${xp} XP`, gameCode, now
      );
    }

    const sessionInsert = await db.runAsync(
      `INSERT INTO arcade_sessions (game_code, linked_quest_id, score, max_score, local_date, xp_awarded, coins_awarded, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      gameCode, linkedQuestId, safeScore, safeMax, today, xp, coins, now
    );

    const club = await db.getFirstAsync('SELECT total_xp FROM club_state WHERE id = 1');
    const level = getClubLevel(club?.total_xp || 0);
    const newlyUnlocked = await evaluateAchievements(db);
    const newlyUnlockedMembers = await unlockMembersForLevel(db, level);
    result = {
      score: safeScore,
      maxScore: safeMax,
      sessionId: sessionInsert.lastInsertRowId,
      xp,
      coins,
      rewarded: eligible,
      rewardedPlaysLeft: Math.max(0, DAILY_REWARDED_PLAYS - (sessions?.count || 0) - (eligible ? 1 : 0)),
      newlyUnlocked,
      newlyUnlockedMembers,
    };
  });

  return result;
}
