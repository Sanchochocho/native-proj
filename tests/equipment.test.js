const { isEquipmentSelectionDisabled, isMemberCompatibleWithItem } = require('../src/utils/equipment');

describe('member equipment selection state', () => {
  test('SQLite zero is normalized to boolean false for an available member', () => {
    const result = isEquipmentSelectionDisabled(false, { is_equipped: 0, equipped_member_id: null }, 'yui');
    expect(result).toBe(false);
    expect(typeof result).toBe('boolean');
  });

  test('selection is disabled while saving or for the member already wearing the item', () => {
    expect(isEquipmentSelectionDisabled(true, { is_equipped: 0 }, 'yui')).toBe(true);
    expect(isEquipmentSelectionDisabled(false, { is_equipped: 1, equipped_member_id: 'yui' }, 'yui')).toBe(true);
    expect(isEquipmentSelectionDisabled(false, { is_equipped: 1, equipped_member_id: 'mio' }, 'yui')).toBe(false);
  });

  test('pick charm is compatible only with guitar and bass players', () => {
    expect(isMemberCompatibleWithItem('pick_charm', 'yui')).toBe(true);
    expect(isMemberCompatibleWithItem('pick_charm', 'mio')).toBe(true);
    expect(isMemberCompatibleWithItem('pick_charm', 'azusa')).toBe(true);
    expect(isMemberCompatibleWithItem('pick_charm', 'ritsu')).toBe(false);
    expect(isMemberCompatibleWithItem('pick_charm', 'tsumugi')).toBe(false);
    expect(isMemberCompatibleWithItem('pastel_ribbon', 'ritsu')).toBe(true);
  });
});
