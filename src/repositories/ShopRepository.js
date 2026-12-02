import { getDatabase } from '../database/connection';

export async function getCatalogItems() {
  return getDatabase().getAllAsync('SELECT * FROM items WHERE is_active = 1 ORDER BY category, price');
}

export async function getInventoryItems() {
  return getDatabase().getAllAsync(
    `SELECT inv.id, inv.item_id, inv.equipped_member_id, inv.acquired_at, inv.is_equipped,
            it.name, it.category, it.price, it.required_level, it.asset_key, it.target_type, it.slot
     FROM inventory inv JOIN items it ON it.id = inv.item_id ORDER BY inv.acquired_at DESC`
  );
}
