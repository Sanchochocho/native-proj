// SQLite returns inventory flags as 0/1. Normalize them before passing state
// into React Native props such as Pressable.disabled.
export function isEquipmentSelectionDisabled(busy, item, memberId) {
  return Boolean(busy || (item?.is_equipped && item.equipped_member_id === memberId));
}
