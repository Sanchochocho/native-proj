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
}
