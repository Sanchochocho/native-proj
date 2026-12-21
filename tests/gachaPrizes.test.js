const {
  buildReel, isHighlight, PRIZE_KINDS, randomPrize, reelTickTimes, SHOWCASE, slotStopTimes, SLOT_FIRST_MS, SLOT_STEP_MS, SLOT_SUSPENSE_MS, summarize, toPrize,
} = require('../src/gacha/prizes');

const background = { type: 'item', itemId: 'autumn_room_bg', itemName: 'Осенний закат', assetKey: 'autumn_room_bg', category: 'backgrounds' };

describe('club radio prizes', () => {
  test('every pull type gets its own look', () => {
    expect(toPrize(background)).toMatchObject({ kind: 'background', assetKey: 'autumn_room_bg', name: 'Осенний закат' });
    expect(toPrize({ type: 'item', itemName: 'Лампа', assetKey: 'warm_lamp', category: 'room' }).kind).toBe('item');
    expect(toPrize({ type: 'character', memberId: 'ritsu', guaranteed: true })).toMatchObject({ kind: 'character', memberId: 'ritsu', name: 'Рицу', guaranteed: true });
    expect(toPrize({ type: 'coins', itemName: 'Лампа', coinsAwarded: 45 }).name).toBe('+45 монет');
    expect(toPrize({ type: 'food', foodName: 'Печенье', icon: 'cookie' })).toMatchObject({ kind: 'food', icon: 'cookie' });
    expect(toPrize({ type: 'none' }).kind).toBe('none');
  });

  test('only members and backgrounds get a full-screen moment', () => {
    expect(Object.keys(PRIZE_KINDS).filter((kind) => isHighlight({ kind }))).toEqual(['character', 'background']);
    expect(isHighlight(undefined)).toBe(false);
  });

  test('the reel stops on the real prize and the idle display shows backgrounds', () => {
    const prize = toPrize(background);
    const reel = buildReel(prize, { length: 46, winIndex: 41 });
    expect(reel).toHaveLength(46);
    expect(reel[41]).toBe(prize);
    expect(reel.every((card) => PRIZE_KINDS[card.kind])).toBe(true);
    expect(SHOWCASE.filter((card) => card.kind === 'background')).toHaveLength(3);
    expect(randomPrize(() => 0.1).kind).toBe('background');
  });

  test('reel ticks slow down together with the reel', () => {
    const times = reelTickTimes({ distance: 3900, step: 100, duration: 5000, easing: (t) => 1 - (1 - t) ** 3 });
    const gaps = times.slice(1).map((time, index) => time - times[index]);
    expect(times.length).toBeGreaterThan(10);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(80);
    expect(gaps[gaps.length - 1]).toBeGreaterThan(gaps[0] * 2);
    expect(times[times.length - 1]).toBeLessThanOrEqual(5000);
  });

  test('windows of a 10-pull stop in order and a rare one takes longer', () => {
    const times = slotStopTimes([{ kind: 'none' }, { kind: 'background' }, { kind: 'food' }]);
    expect(times).toEqual([SLOT_FIRST_MS, SLOT_FIRST_MS + SLOT_STEP_MS + SLOT_SUSPENSE_MS, SLOT_FIRST_MS + 2 * SLOT_STEP_MS + SLOT_SUSPENSE_MS]);
  });

  test('summary skips empty groups and shows coins won', () => {
    expect(summarize([{ kind: 'none' }, { kind: 'coins' }, { kind: 'background' }, { kind: 'none' }], 60).map((group) => `${group.name} ${group.count}`))
      .toEqual(['Фоны 1', 'Монеты +60', 'Помехи 2']);
  });
});
