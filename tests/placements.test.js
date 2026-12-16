// Clothes and furniture must fit on every member, pose and room.
const fs = require('fs');
const path = require('path');
const { MEMBER_POINTS, POSES, ROOM_SHAPES, ROOM_SPOTS, SPRITE_SIZE, WEARABLE_SHAPES, roomItemBox, wearableBox, wearableStyle } = require('../src/utils/placements');
const { ITEMS, MEMBERS } = require('../src/utils/constants');

const pngSize = (file) => {
  const data = fs.readFileSync(path.join(__dirname, '..', 'assets', file));
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
};
const WEARABLE_FILES = { pastel_ribbon: 'ribbon', star_hairpin: 'star_hairpin', music_badge: 'music_badge', pick_charm: 'pick_charm' };

describe('clothes', () => {
  test('every shop item for members has a shape of the right slot and proportions', () => {
    ITEMS.filter((item) => item.targetType === 'member').forEach((item) => {
      expect(WEARABLE_SHAPES[item.assetKey]?.slot).toBe(item.slot);
      expect(WEARABLE_SHAPES[item.assetKey].size).toEqual(pngSize(`items/wearables/${WEARABLE_FILES[item.assetKey]}.png`));
    });
  });

  test.each(MEMBERS.map((member) => member.id))('%s: everything sits in place in every pose', (id) => {
    POSES.forEach((pose) => {
      const points = MEMBER_POINTS[id][pose];
      Object.keys(WEARABLE_SHAPES).forEach((key) => {
        const box = wearableBox(key, id, pose);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width).toBeLessThanOrEqual(SPRITE_SIZE);
        // Hair items stay above the eyes; a badge and a pendant never touch the face.
        if (WEARABLE_SHAPES[key].slot === 'hair') expect(box.top + box.height).toBeLessThan(points.neck[1] - 18);
        else expect(box.top).toBeGreaterThan(points.neck[1] - 2);
      });
      const badge = wearableBox('music_badge', id, pose);
      const charm = wearableBox('pick_charm', id, pose);
      expect(badge.left).toBeGreaterThan(charm.left + charm.width / 2); // not on top of each other
    });
  });

  test('clothes move with the pose', () => {
    expect(wearableStyle('pick_charm', 'azusa', 'idle').left).not.toBe(wearableStyle('pick_charm', 'azusa', 'practice').left);
    expect(wearableBox('pick_charm', 'azusa', 'unknown')).toEqual(wearableBox('pick_charm', 'azusa', 'idle'));
    expect(wearableBox('unknown', 'azusa', 'idle')).toBeNull();
  });
});

describe('room', () => {
  const rooms = ['clubroom_bg', ...ITEMS.filter((item) => item.slot === 'background').map((item) => item.assetKey)];
  const decor = ITEMS.filter((item) => item.targetType === 'room' && item.slot !== 'background');

  test('every room has all the spots and every item has a shape', () => {
    rooms.forEach((room) => decor.forEach((item) => expect(ROOM_SPOTS[room][item.slot]).toBeTruthy()));
    decor.forEach((item) => {
      expect(ROOM_SHAPES[item.assetKey]?.slot).toBe(item.slot);
      expect(ROOM_SHAPES[item.assetKey].size).toEqual(pngSize(`items/${item.assetKey}.png`));
    });
  });

  test.each([[363, 236], [290, 184], [560, 260]])('items stand on their spots on a %d×%d stage', (width, height) => {
    rooms.forEach((room) => decor.forEach((item) => {
      const box = roomItemBox(item.assetKey, room, width, height);
      const [w, h] = ROOM_SHAPES[item.assetKey].size;
      expect(box.width / box.height).toBeCloseTo(w / h, 5); // never stretched
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.left + box.width).toBeLessThanOrEqual(width);
      expect(box.top).toBeGreaterThanOrEqual(0);
      const bottom = (box.top + box.height) / height;
      if (item.slot === 'table') { expect(bottom).toBeGreaterThan(0.53); expect(bottom).toBeLessThan(0.565); }
      if (item.slot === 'floor') expect(bottom).toBeGreaterThan(0.6);
      if (item.slot === 'wall') expect(bottom).toBeLessThan(0.4);
    }));
  });
});
