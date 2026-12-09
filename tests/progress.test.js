import { getBondRank, getClubLevel, getLevelProgress } from '../src/services/ProgressService';
import { getLocalDate } from '../src/utils/date';

describe('ProgressService', () => {
  test.each([
    [0, 1], [99, 1], [100, 2], [249, 2], [250, 3], [700, 5], [2699, 9], [2700, 10], [3199, 10], [3200, 11], [5700, 16],
  ])('XP %i -> level %i', (xp, level) => {
    expect(getClubLevel(xp)).toBe(level);
  });

  test('level progress inside a regular level', () => {
    const progress = getLevelProgress(150);
    expect(progress).toMatchObject({ level: 2, current: 50, needed: 150, nextThreshold: 250 });
    expect(progress.percentage).toBeCloseTo(33.33, 1);
  });

  test('level progress after the last threshold uses 500 XP steps', () => {
    expect(getLevelProgress(2950)).toMatchObject({ level: 10, current: 250, needed: 500, nextThreshold: 3200, percentage: 50 });
  });

  test.each([
    [0, 'Знакомство', 25], [24, 'Знакомство', 25], [25, 'Друг', 60], [60, 'Близкий друг', 100], [150, 'Лучший друг', null],
  ])('bond %i -> %s', (points, title, next) => {
    expect(getBondRank(points)).toMatchObject({ title, next });
  });
});

describe('date utils', () => {
  test('getLocalDate pads month and day', () => {
    expect(getLocalDate(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
  });
});
