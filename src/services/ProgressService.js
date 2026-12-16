import { LEVEL_THRESHOLDS } from '../utils/constants';

export function getClubLevel(totalXp = 0) {
  let level = 1;
  for (let index = 0; index < LEVEL_THRESHOLDS.length; index += 1) {
    if (totalXp >= LEVEL_THRESHOLDS[index]) level = index + 1;
  }
  if (totalXp >= LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) {
    const extra = totalXp - LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
    level = 10 + Math.floor(extra / 500);
  }
  return level;
}

export function getLevelProgress(totalXp = 0) {
  const level = getClubLevel(totalXp);
  const currentThreshold = level >= 10
    ? LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + (level - 10) * 500
    : (LEVEL_THRESHOLDS[level - 1] ?? 0);
  const nextThreshold = level >= 10 ? currentThreshold + 500 : LEVEL_THRESHOLDS[level];
  return {
    level,
    current: totalXp - currentThreshold,
    needed: nextThreshold - currentThreshold,
    total: totalXp,
    nextThreshold,
    percentage: Math.min(100, Math.max(0, ((totalXp - currentThreshold) / (nextThreshold - currentThreshold)) * 100)),
  };
}

export const BOND_RANKS = [
  { title: 'Знакомство', from: 0, next: 25 },
  { title: 'Друг', from: 25, next: 60 },
  { title: 'Близкий друг', from: 60, next: 100 },
  { title: 'Лучший друг', from: 100, next: null },
];

export function getBondRank(points = 0) {
  return [...BOND_RANKS].reverse().find((rank) => points >= rank.from) || BOND_RANKS[0];
}
