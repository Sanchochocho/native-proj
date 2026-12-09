import { getDatabase } from '../database/connection';
import { MEMBERS } from '../utils/constants';

// The members table stores only progress (bond, unlock state). Screens also need
// the static profile fields (shortName, accent, description) from constants.
export function withMemberProfile(row) {
  if (!row) return row;
  const profile = MEMBERS.find((member) => member.id === row.id);
  return profile ? { ...profile, ...row } : row;
}

export async function getAllMembers() {
  const rows = await getDatabase().getAllAsync(
    `SELECT * FROM members
     ORDER BY CASE id WHEN 'yui' THEN 1 WHEN 'mio' THEN 2 WHEN 'ritsu' THEN 3 WHEN 'tsumugi' THEN 4 ELSE 5 END`
  );
  return rows.map(withMemberProfile);
}

export async function getMemberById(memberId) {
  return withMemberProfile(await getDatabase().getFirstAsync('SELECT * FROM members WHERE id = ?', memberId));
}
