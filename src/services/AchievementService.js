import { getClubLevel } from './ProgressService';
import { getIsoNow } from '../utils/date';

export async function evaluateAchievements(db) {
  const club = await db.getFirstAsync('SELECT * FROM club_state WHERE id = 1');
  const completed = await db.getFirstAsync("SELECT COUNT(*) AS count FROM quests WHERE status = 'completed'");
  const purchased = await db.getFirstAsync('SELECT COUNT(*) AS count FROM inventory');
  const bestBond = await db.getFirstAsync('SELECT MAX(bond_points) AS points FROM members');
  const level = getClubLevel(club?.total_xp || 0);
  const count = completed?.count || 0;
  const bond = bestBond?.points || 0;
  const conditions = [
    ['FIRST_QUEST', count >= 1],
    ['QUEST_5', count >= 5],
    ['QUEST_10', count >= 10],
    ['CLUB_LEVEL_3', level >= 3],
    ['FIRST_PURCHASE', (purchased?.count || 0) >= 1],
    ['BOND_25', bond >= 25],
  ];
  const newlyUnlocked = [];
  for (const [code, passed] of conditions) {
    if (!passed) continue;
    const result = await db.runAsync(
      'INSERT OR IGNORE INTO unlocked_achievements (achievement_code, unlocked_at) VALUES (?, ?)',
      code, getIsoNow()
    );
    if (result.changes > 0) newlyUnlocked.push(code);
  }
  return newlyUnlocked;
}
