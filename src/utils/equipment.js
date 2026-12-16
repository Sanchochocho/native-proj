import { ITEMS } from './constants';

// SQLite returns inventory flags as 0/1. Normalize them before passing state
// into React Native props such as Pressable.disabled.
export function isEquipmentSelectionDisabled(busy, item, memberId) {
  return Boolean(busy || (item?.is_equipped && item.equipped_member_id === memberId));
}

export function isMemberCompatibleWithItem(itemOrId, memberId) {
  const itemId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.item_id || itemOrId?.id;
  const definition = ITEMS.find((item) => item.id === itemId);
  return !definition?.compatibleMemberIds || definition.compatibleMemberIds.includes(memberId);
}

export function getItemCompatibilityLabel(itemOrId) {
  const itemId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.item_id || itemOrId?.id;
  return ITEMS.find((item) => item.id === itemId)?.compatibilityLabel || null;
}
