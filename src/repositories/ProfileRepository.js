import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';
import { ensureQuests } from '../services/QuestService';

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
  await ensureQuests();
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
