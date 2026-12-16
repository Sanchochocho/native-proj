import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';
import { evaluateAchievements } from './AchievementService';
import { trackQuestEvent } from './QuestService';
import { getClubLevel } from './ProgressService';
import { getItemCompatibilityLabel, isMemberCompatibleWithItem } from '../utils/equipment';

export async function purchaseItem(itemId) {
  const db = getDatabase();
  let result = null;
  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync('SELECT * FROM items WHERE id = ? AND is_active = 1', itemId);
    if (!item) throw new Error('Предмет больше недоступен.');
    const owned = await db.getFirstAsync('SELECT id FROM inventory WHERE item_id = ?', itemId);
    if (owned) throw new Error('Этот предмет уже есть в инвентаре.');
    const club = await db.getFirstAsync('SELECT total_xp, coins FROM club_state WHERE id = 1');
    const level = getClubLevel(club?.total_xp || 0);
    if (level < item.required_level) throw new Error(`Предмет откроется на ${item.required_level} уровне клуба.`);
    if ((club?.coins || 0) < item.price) throw new Error(`Не хватает ${item.price - (club?.coins || 0)} монет.`);
    const now = getIsoNow();
    await db.runAsync('UPDATE club_state SET coins = coins - ?, updated_at = ? WHERE id = 1', item.price, now);
    await db.runAsync('INSERT INTO inventory (item_id, equipped_member_id, acquired_at, is_equipped) VALUES (?, NULL, ?, 0)', item.id, now);
    await db.runAsync(
      'INSERT INTO transactions (type, amount, description, related_id, created_at) VALUES (\'purchase\', ?, ?, ?, ?)',
      -item.price, `Покупка: ${item.name}`, item.id, now
    );
    const newlyUnlocked = await evaluateAchievements(db);
    result = { item, newlyUnlocked, missions: await trackQuestEvent(db, { type: 'item_obtained' }) };
  });
  return result;
}

export async function equipItem(itemId, memberId = null) {
  const db = getDatabase();
  let result = null;
  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync('SELECT * FROM items WHERE id = ?', itemId);
    const owned = await db.getFirstAsync('SELECT id FROM inventory WHERE item_id = ?', itemId);
    if (!item || !owned) throw new Error('Предмет не найден в инвентаре.');
    if (item.target_type === 'member' && !memberId) throw new Error('Выбери участницу для экипировки.');
    if (item.target_type === 'member' && !isMemberCompatibleWithItem(item.id, memberId)) {
      throw new Error(getItemCompatibilityLabel(item.id) || 'Этот аксессуар не подходит участнице.');
    }
    if (item.target_type === 'room') memberId = null;

    if (item.target_type === 'member') {
      await db.runAsync(
        `UPDATE inventory SET is_equipped = 0
         WHERE is_equipped = 1 AND equipped_member_id = ?
         AND item_id IN (SELECT id FROM items WHERE slot = ? AND target_type = 'member')`,
        memberId, item.slot
      );
    } else {
      await db.runAsync(
        `UPDATE inventory SET is_equipped = 0
         WHERE is_equipped = 1 AND equipped_member_id IS NULL
         AND item_id IN (SELECT id FROM items WHERE slot = ? AND target_type = 'room')`,
        item.slot
      );
    }
    await db.runAsync(
      'UPDATE inventory SET is_equipped = 1, equipped_member_id = ? WHERE item_id = ?',
      memberId, itemId
    );
    result = { missions: await trackQuestEvent(db, { type: 'equip' }) };
  });
  return result;
}

export async function unequipItem(itemId) {
  await getDatabase().runAsync('UPDATE inventory SET is_equipped = 0, equipped_member_id = NULL WHERE item_id = ?', itemId);
}
