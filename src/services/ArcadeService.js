import { getDatabase } from '../database/connection';
import { getIsoNow, getLocalDate } from '../utils/date';
import { evaluateAchievements } from './AchievementService';
import { trackQuestEvent } from './QuestService';
import { ARCADE_DIFFICULTIES, arcadeReward } from '../utils/constants';

const DAILY_REWARDED_PLAYS = 3;
const FIRST_RECORD_RATIO = 0.6;

export async function rewardArcadeRun({ gameCode, score, maxScore, difficulty = 'easy' }) {
  const db = getDatabase();
  const safeScore = Math.max(0, Math.min(Number(maxScore) || 0, Number(score) || 0));
  const safeMax = Math.max(1, Number(maxScore) || 1);
  const today = getLocalDate();
  const level = ARCADE_DIFFICULTIES[difficulty] || ARCADE_DIFFICULTIES.easy;
  let result;

  await db.withTransactionAsync(async () => {
    const sessions = await db.getFirstAsync(
      'SELECT COUNT(*) AS count FROM arcade_sessions WHERE local_date = ? AND (xp_awarded > 0 OR coins_awarded > 0)',
      today
    );
    const eligible = (sessions?.count || 0) < DAILY_REWARDED_PLAYS;
    const accuracy = safeScore / safeMax;
    const earned = arcadeReward(gameCode, level.id, accuracy);
    const xp = eligible ? earned.xp : 0;
    const coins = eligible ? earned.coins : 0;
    const now = getIsoNow();

    if (xp > 0 || coins > 0) {
      await db.runAsync(
        'UPDATE club_state SET total_xp = total_xp + ?, coins = coins + ?, updated_at = ? WHERE id = 1',
        xp, coins, now
      );
      await db.runAsync(
        'INSERT INTO transactions (type, amount, description, related_id, created_at) VALUES (\'arcade_reward\', ?, ?, ?, ?)',
        coins, `Награда за мини-игру ${gameCode} (${level.label}): +${xp} XP`, gameCode, now
      );
    }

    const previous = await db.getFirstAsync(
      'SELECT MAX(score * 1.0 / MAX(max_score, 1)) AS best FROM arcade_sessions WHERE game_code = ? AND difficulty = ?',
      gameCode, level.id
    );
    // A perfect run counts even when it only repeats a perfect record:
    // otherwise record missions would become impossible.
    const isRecord = accuracy >= 1
      || (previous?.best == null ? accuracy >= FIRST_RECORD_RATIO : accuracy > previous.best);

    const sessionInsert = await db.runAsync(
      `INSERT INTO arcade_sessions (game_code, score, max_score, difficulty, local_date, xp_awarded, coins_awarded, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      gameCode, safeScore, safeMax, level.id, today, xp, coins, now
    );

    const newlyUnlocked = await evaluateAchievements(db);
    const missions = await trackQuestEvent(db, {
      type: 'arcade_run', game: gameCode, difficulty: level.id, ratio: accuracy, isRecord,
    });
    result = {
      score: safeScore,
      maxScore: safeMax,
      sessionId: sessionInsert.lastInsertRowId,
      xp,
      coins,
      difficulty: level.label,
      difficultyId: level.id,
      multiplier: level.reward,
      rewarded: eligible,
      rewardedPlaysLeft: Math.max(0, DAILY_REWARDED_PLAYS - (sessions?.count || 0) - (eligible ? 1 : 0)),
      newlyUnlocked,
      missions,
    };
  });

  return result;
}
