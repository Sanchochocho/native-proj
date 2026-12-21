// Club Radio prizes: how a pull is named and coloured, and the timing of the
// reels. No React here, so everything can be tested on its own.
import { CARE_FOODS, ITEMS, MEMBERS } from '../utils/constants';

// `rank` sorts prizes by rarity; from HIGHLIGHT_RANK up a prize of a 10-pull
// gets its own full-screen moment.
export const PRIZE_KINDS = {
  character: { label: 'НОВАЯ УЧАСТНИЦА', color: '#FFD166', tile: '#5B4316', rank: 5, sound: 'jackpot' },
  background: { label: 'ФОН ДЛЯ КОМНАТЫ', color: '#FF8FC7', tile: '#552447', rank: 4, sound: 'jackpot' },
  item: { label: 'НОВЫЙ ПРЕДМЕТ', color: '#B79CFF', tile: '#3A2B66', rank: 3, sound: 'unlock' },
  coins: { label: 'ДУБЛИКАТ → МОНЕТЫ', color: '#FFB45E', tile: '#553617', rank: 2, sound: 'coin' },
  food: { label: 'УГОЩЕНИЕ', color: '#7FE0A8', tile: '#1F4A37', rank: 1, sound: 'success' },
  none: { label: 'ПОМЕХИ', color: '#8C7E9B', tile: '#2B2236', rank: 0, sound: 'miss' },
};
export const HIGHLIGHT_RANK = 4;

const itemPrize = (item) => ({ kind: item.category === 'backgrounds' ? 'background' : 'item', assetKey: item.assetKey, name: item.name });
const foodPrize = (food) => ({ kind: 'food', icon: food.icon, name: food.name });
const NOTHING = { kind: 'none', icon: 'noise', name: 'Помехи' };
const MYSTERY_MEMBER = { kind: 'character', icon: '?', name: 'Участница' };

// Result of GachaService.pullCharacters → what the screen shows.
export function toPrize(pull) {
  if (pull?.type === 'character') {
    const member = { ...MEMBERS.find((entry) => entry.id === pull.memberId), ...pull.member };
    return { kind: 'character', icon: '?', memberId: pull.memberId, name: member.shortName || member.name || 'Новая участница', note: member.instrument, guaranteed: Boolean(pull.guaranteed) };
  }
  if (pull?.type === 'item') {
    const background = pull.category === 'backgrounds';
    return {
      kind: background ? 'background' : 'item', assetKey: pull.assetKey || pull.itemId, name: pull.itemName,
      note: background ? 'Уже у тебя. Включи его в клубе кнопкой «Сменить фон».' : 'Уже в инвентаре.',
    };
  }
  if (pull?.type === 'coins') return { kind: 'coins', icon: 'coin', name: `+${pull.coinsAwarded} монет`, note: `«${pull.itemName}» у тебя уже есть.` };
  if (pull?.type === 'food') return { kind: 'food', icon: pull.icon || 'cookie', name: pull.foodName, note: 'Добавлено в запас еды клуба.' };
  return { ...NOTHING, note: 'На этой волне тихо. Гарантия участницы стала ближе!' };
}

const BACKGROUNDS = ITEMS.filter((item) => item.category === 'backgrounds').map(itemPrize);
const THINGS = ITEMS.filter((item) => item.category !== 'backgrounds').map(itemPrize);
const FOODS = CARE_FOODS.map(foodPrize);
const pick = (list, random) => list[Math.floor(random() * list.length) % list.length];

// A card that flies past on the reel.
export function randomPrize(random = Math.random) {
  const roll = random();
  if (roll < 0.05) return MYSTERY_MEMBER;
  if (roll < 0.15) return pick(BACKGROUNDS, random);
  if (roll < 0.45) return pick(THINGS, random);
  if (roll < 0.75) return pick(FOODS, random);
  return NOTHING;
}

// Cards of the single-pull reel with the real prize at `winIndex`.
export function buildReel(prize, { length, winIndex, random = Math.random }) {
  return Array.from({ length }, (_, index) => (index === winIndex ? prize : randomPrize(random)));
}

// One of everything, for the idle display in front of the player.
export const SHOWCASE = [
  MYSTERY_MEMBER, BACKGROUNDS[0], THINGS[0], FOODS[2], BACKGROUNDS[1], THINGS[4], FOODS[1], BACKGROUNDS[2], THINGS[1], FOODS[0],
].filter(Boolean);

// Moments (ms) when a card border passes the needle, for the ticking sound.
// `minGap` drops ticks that would merge into a buzz.
export function reelTickTimes({ distance, step, duration, easing, minGap = 80 }) {
  const times = [];
  let passed = 0;
  let last = -minGap;
  for (let time = 0; time <= duration; time += 8) {
    const card = Math.floor((distance * easing(time / duration)) / step + 0.5);
    if (card > passed) {
      passed = card;
      if (time - last >= minGap) { times.push(time); last = time; }
    }
  }
  return times;
}

export const SLOT_FIRST_MS = 1300;
export const SLOT_STEP_MS = 300;
export const SLOT_SUSPENSE_MS = 950;

// When each window of a 10-pull stops. A rare prize keeps spinning longer.
export function slotStopTimes(prizes) {
  let time = SLOT_FIRST_MS;
  return prizes.map((prize, index) => {
    if (index) time += SLOT_STEP_MS;
    if (isHighlight(prize)) time += SLOT_SUSPENSE_MS;
    return time;
  });
}

export function isHighlight(prize) {
  return PRIZE_KINDS[prize?.kind]?.rank >= HIGHLIGHT_RANK;
}

// "Участницы 1 · Фоны 1 · …" without empty groups, rarest first.
const GROUP_NAMES = { character: 'Участницы', background: 'Фоны', item: 'Предметы', coins: 'Монеты', food: 'Еда', none: 'Помехи' };
export function summarize(prizes, duplicateCoins = 0) {
  return Object.keys(PRIZE_KINDS)
    .map((kind) => ({ kind, name: GROUP_NAMES[kind], count: prizes.filter((prize) => prize.kind === kind).length }))
    .filter((group) => group.count)
    .map((group) => (group.kind === 'coins' ? { ...group, count: `+${duplicateCoins}` } : group));
}
