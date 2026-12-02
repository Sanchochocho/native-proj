import { getDatabase } from '../database/connection';

export async function getAllMembers() {
  return getDatabase().getAllAsync(
    `SELECT * FROM members
     ORDER BY CASE id WHEN 'yui' THEN 1 WHEN 'mio' THEN 2 WHEN 'ritsu' THEN 3 WHEN 'tsumugi' THEN 4 ELSE 5 END`
  );
}

export async function getMemberById(memberId) {
  return getDatabase().getFirstAsync('SELECT * FROM members WHERE id = ?', memberId);
}


export async function unlockMembersForLevel(db, level) {
  const order = [
    { id: 'yui', level: 1 },
    { id: 'mio', level: 2 },
    { id: 'ritsu', level: 3 },
    { id: 'tsumugi', level: 4 },
    { id: 'azusa', level: 5 },
  ];
  const unlocked = [];
  for (const member of order) {
    if (level < member.level) continue;
    const result = await db.runAsync('UPDATE members SET is_unlocked = 1 WHERE id = ? AND is_unlocked = 0', member.id);
    if (result.changes > 0) unlocked.push(member.id);
  }
  return unlocked;
}
