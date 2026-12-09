import { getDatabase } from '../database/connection';
import { ACHIEVEMENTS } from '../utils/constants';
import { getAllMembers } from './MemberRepository';
import { getCatalogItems, getInventoryItems } from './ShopRepository';
import { loadMemberCare } from '../services/ClubCareService';

export async function loadGameData() {
  const db = getDatabase();
  const profile = await db.getFirstAsync('SELECT * FROM app_profile WHERE id = 1');
  const club = await db.getFirstAsync('SELECT * FROM club_state WHERE id = 1');
  const gacha = await db.getFirstAsync('SELECT * FROM gacha_state WHERE id = 1');
  const memberCare = await loadMemberCare(db);
  const members = await getAllMembers();
  const quests = await db.getAllAsync('SELECT * FROM quests ORDER BY local_date DESC, id DESC LIMIT 100');
  const items = await getCatalogItems();
  const inventory = await getInventoryItems();
  const unlockedRows = await db.getAllAsync('SELECT achievement_code, unlocked_at FROM unlocked_achievements');
  const unlocked = new Map(unlockedRows.map((row) => [row.achievement_code, row.unlocked_at]));
  const achievements = ACHIEVEMENTS.map((item) => ({ ...item, unlockedAt: unlocked.get(item.code) || null }));
  const activity = await db.getAllAsync('SELECT * FROM daily_activity ORDER BY local_date DESC LIMIT 30');
  const transactions = await db.getAllAsync('SELECT * FROM transactions ORDER BY created_at DESC LIMIT 30');
  const arcadeSessions = await db.getAllAsync('SELECT * FROM arcade_sessions ORDER BY created_at DESC LIMIT 20');
  const focusSessionRows = await db.getAllAsync(
    `SELECT fs.* FROM quest_focus_sessions fs JOIN quests q ON q.id = fs.quest_id
     WHERE q.status = 'active' ORDER BY fs.started_at DESC`
  );
  const focusSessions = Object.fromEntries(focusSessionRows.map((session) => [session.quest_id, session]));
  const settingsRows = await db.getAllAsync('SELECT key, value FROM app_settings');
  const settings = { sound: true, reducedAnimations: false, reminders: false };
  settingsRows.forEach((row) => { settings[row.key] = row.value === 'true'; });
  return { profile, club, gacha, members, quests, items, inventory, achievements, activity, transactions, arcadeSessions, focusSessions, settings, care: memberCare.care, foodStock: memberCare.foodStock, dailyCheckinClaimed: memberCare.dailyCheckinClaimed };
}

export async function getTodayActivity(date) {
  const row = await getDatabase().getFirstAsync('SELECT completed_count FROM daily_activity WHERE local_date = ?', date);
  return row?.completed_count || 0;
}
