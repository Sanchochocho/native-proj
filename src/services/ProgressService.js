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

export function getBondRank(points = 0) {
  if (points >= 100) return { title: 'Лучший друг', next: null, from: 100 };
  if (points >= 60) return { title: 'Близкий друг', next: 100, from: 60 };
  if (points >= 25) return { title: 'Друг', next: 60, from: 25 };
  return { title: 'Знакомство', next: 25, from: 0 };
}
