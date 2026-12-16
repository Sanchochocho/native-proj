import { MEMBERS, ITEMS } from '../utils/constants';

export async function seedStaticData(db) {
  await db.runAsync('INSERT OR IGNORE INTO gacha_state (id) VALUES (1)');
  for (const member of MEMBERS) {
    await db.runAsync(
      `INSERT OR IGNORE INTO members (id, name, instrument, bond_points, is_unlocked)
       VALUES (?, ?, ?, 0, 0)`,
      member.id, member.name, member.instrument
    );
  }

  for (const item of ITEMS) {
    await db.runAsync(
      `INSERT OR IGNORE INTO items (id, name, category, price, required_level, asset_key, target_type, slot, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      item.id, item.name, item.category, item.price, item.requiredLevel, item.assetKey, item.targetType, item.slot
    );
  }

  // Older saves may have equipped instrument-specific accessories before the
  // compatibility rules existed. Clear only those invalid assignments.
  for (const item of ITEMS) {
    if (item.targetType !== 'member' || !item.compatibleMemberIds?.length) continue;
    const placeholders = item.compatibleMemberIds.map(() => '?').join(', ');
    await db.runAsync(
      `UPDATE inventory SET is_equipped = 0, equipped_member_id = NULL
       WHERE item_id = ? AND is_equipped = 1 AND equipped_member_id IS NOT NULL
       AND equipped_member_id NOT IN (${placeholders})`,
      item.id, ...item.compatibleMemberIds
    );
  }
}
