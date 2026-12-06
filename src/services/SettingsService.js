import { getDatabase } from '../database/connection';

export async function saveSetting(key, value) {
  await getDatabase().runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
    key, String(Boolean(value))
  );
}

export async function resetGameData() {
  const db = getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM app_profile');
    await db.runAsync('DELETE FROM club_state');
    await db.runAsync('DELETE FROM quests');
    await db.runAsync('DELETE FROM inventory');
    await db.runAsync('DELETE FROM unlocked_achievements');
    await db.runAsync('DELETE FROM daily_activity');
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync("UPDATE members SET bond_points = 0, is_unlocked = CASE WHEN id = 'yui' THEN 1 ELSE 0 END");
    await db.runAsync('DELETE FROM arcade_sessions');
    await db.runAsync("DELETE FROM app_settings WHERE key NOT IN ('world_leaderboard_auth', 'world_leaderboard_joined')");
  });
}
