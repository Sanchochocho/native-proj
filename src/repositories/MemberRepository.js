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
