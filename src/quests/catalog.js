// Mission catalogue: what can be asked of the player, how a game event moves a
// mission forward, and how a period (day / week) is filled.
//
// Every slot has a fixed reward and several variants. A new period picks one
// variant per slot, so the missions change but the total never does:
// 100 coins for all 7 daily missions, 120 coins for all 5 weekly ones.
import { ARCADE_DIFFICULTY_ORDER, ARCADE_GAMES } from '../utils/constants';

export const XP_PER_COIN = 2;
export const COMPLETED_VISIBLE_MS = 24 * 60 * 60 * 1000;
export const QUEST_PERIOD_MS = { daily: 24 * 60 * 60 * 1000, weekly: 168 * 60 * 60 * 1000 };

const GAMES = Object.keys(ARCADE_GAMES);
const PASS = 0.6;
// Same thresholds as starsFor() in the arcade engine.
const TWO_STARS = 0.65;
const THREE_STARS = 0.9;

const gameTitle = (params) => `«${ARCADE_GAMES[params?.game]?.title || 'Аркада'}»`;
const atLeast = (event, level) => ARCADE_DIFFICULTY_ORDER.indexOf(event.difficulty) >= ARCADE_DIFFICULTY_ORDER.indexOf(level);
const played = (event) => event.type === 'arcade_run' && event.ratio > 0;
const passed = (event, ratio = PASS) => event.type === 'arcade_run' && event.ratio >= ratio;
const isRecord = (event) => event.type === 'arcade_run' && event.isRecord;
const care = (...actions) => (event) => event.type === 'care' && actions.includes(event.action);
const is = (type) => (event) => event.type === type;

const RECORD_HINT = 'Первый результат от 60% и идеальные 100% тоже засчитываются.';

// title / description: text, or a function of the mission params.
// matches(event, params): does this event count?
// distinct(event): count only different values (for example, different games).
// available(context): can the player do it right now? (default: yes)
export const QUEST_TEMPLATES = {
  // ---- daily ----
  d_runs: { icon: 'joystick', route: 'Arcade', target: 3, title: 'Разогрев перед концертом', description: 'Сыграй 3 партии в любых играх аркады.', matches: played },
  d_different_games: { icon: 'circus', route: 'Arcade', target: 3, title: 'Разносторонний музыкант', description: 'Сыграй в 3 разные игры аркады.', matches: played, distinct: (event) => event.game },
  d_game_twice: { icon: 'replay', route: 'Arcade', target: 2, game: true, title: (p) => `Репетиция: ${gameTitle(p)}`, description: (p) => `Сыграй 2 партии в игре ${gameTitle(p)}.`, matches: (event, p) => played(event) && event.game === p.game },

  d_game_pass: { icon: 'target', route: 'Arcade', target: 1, game: true, title: (p) => `Сдай экзамен: ${gameTitle(p)}`, description: (p) => `Набери не меньше 60% в игре ${gameTitle(p)} на любой сложности.`, matches: (event, p) => passed(event) && event.game === p.game },

  d_three_stars: { icon: 'star', route: 'Arcade', target: 1, title: 'Звезда сцены', description: 'Получи 3 звезды (от 90%) в любой игре аркады.', matches: (event) => passed(event, THREE_STARS) },
  d_normal_pass: { icon: 'note', route: 'Arcade', target: 1, title: 'Выше ставки', description: 'Набери 60% в любой игре на сложности «Нормальный» или выше.', matches: (event) => passed(event) && atLeast(event, 'normal') },
  d_two_passes: { icon: 'score', route: 'Arcade', target: 2, title: 'Двойной успех', description: 'Получи 2 звезды (от 65%) в 2 разных играх.', matches: (event) => passed(event, TWO_STARS), distinct: (event) => event.game },

  d_record: { icon: 'trophy', route: 'Arcade', target: 1, title: 'Новый рекорд', description: `Побей свой рекорд в любой игре. ${RECORD_HINT}`, matches: isRecord },
  d_record_game: { icon: 'medal_gold', route: 'Arcade', target: 1, game: true, title: (p) => `Рекорд: ${gameTitle(p)}`, description: (p) => `Побей свой рекорд в игре ${gameTitle(p)} на любой сложности. ${RECORD_HINT}`, matches: (event, p) => isRecord(event) && event.game === p.game },

  d_feed: { icon: 'onigiri', route: 'ClubRoom', target: 1, title: 'Время перекуса', description: 'Покорми любую участницу клуба.', matches: care('feed'), available: (c) => c.canFeed },
  d_rest: { icon: 'zzz', route: 'ClubRoom', target: 1, title: 'Тихий час', description: 'Дай любой участнице отдохнуть.', matches: care('rest'), available: (c) => c.canRest },
  d_checkin: { icon: 'door', route: 'ClubRoom', target: 1, title: 'Я в клубе!', description: 'Отметься в клубной комнате.', matches: is('checkin'), available: (c) => c.canCheckIn },
  d_food_stock: { icon: 'basket', route: 'Shop', target: 2, title: 'Запас для клуба', description: 'Купи 2 порции любой еды.', matches: is('food_bought') },

  d_play: { icon: 'balloon', route: 'ClubRoom', target: 1, title: 'Время вместе', description: 'Поиграй с любой участницей в клубной комнате.', matches: care('play'), available: (c) => c.canPlay },
  d_mood_game: { icon: 'hearts', route: 'ClubRoom', target: 1, title: 'Подними настроение', description: 'Сыграй в мини-игру для настроения, пока оно ниже 100.', matches: is('mood_game'), available: (c) => c.canMoodGame },
  d_encore: { icon: 'mic', route: 'Arcade', target: 2, title: 'Выход на бис', description: 'Сыграй 2 партии в аркаде.', matches: played },

  d_food: { icon: 'cookie', route: 'Shop', target: 1, title: 'Вкусный сюрприз', description: 'Купи еду для клуба в магазине.', matches: is('food_bought') },
  d_radio: { icon: 'radio', route: 'Members', target: 1, title: 'На волне клуба', description: 'Сделай одну крутку Радио клуба.', matches: is('radio'), available: (c) => c.membersLeft > 0 },
  d_equip: { icon: 'bow', route: 'Inventory', target: 1, title: 'Новый образ', description: 'Надень украшение или поставь предмет в комнату.', matches: is('equip'), available: (c) => c.ownedItems > 0 },

  // ---- weekly ----
  w_runs: { icon: 'guitar', route: 'Arcade', target: 20, title: 'Концертный тур', description: 'Сыграй 20 партий в аркаде.', matches: played },
  w_all_games: { icon: 'ferris', route: 'Arcade', target: 6, title: 'Весь репертуар', description: 'Набери 60% в каждой из 6 игр аркады.', matches: (event) => passed(event), distinct: (event) => event.game },
  w_dailies: { icon: 'calendar', route: null, target: 20, title: 'Железная дисциплина', description: 'Выполни 20 ежедневных заданий.', matches: is('daily_done') },

  w_stars: { icon: 'sparkle', route: 'Arcade', target: 5, title: 'Звёздная неделя', description: 'Получи 3 звезды (от 90%) в 5 партиях.', matches: (event) => passed(event, THREE_STARS) },
  w_normal: { icon: 'notes', route: 'Arcade', target: 6, title: 'Серьёзная практика', description: 'Набери 60% в 6 партиях на «Нормальном» или выше.', matches: (event) => passed(event) && atLeast(event, 'normal') },
  w_hard: { icon: 'fire', route: 'Arcade', target: 3, title: 'Испытание огнём', description: 'Набери 60% в 3 партиях на «Сложном» или «Мастере».', matches: (event) => passed(event) && atLeast(event, 'hard') },

  w_records: { icon: 'medal_star', route: 'Arcade', target: 4, title: 'Охота за рекордами', description: `Побей свой рекорд 4 раза. ${RECORD_HINT}`, matches: isRecord },
  w_record_games: { icon: 'medal_star', route: 'Arcade', target: 3, title: 'Рекордсмен клуба', description: `Побей рекорд в 3 разных играх. ${RECORD_HINT}`, matches: isRecord, distinct: (event) => event.game },

  w_care: { icon: 'hug', route: 'ClubRoom', target: 10, title: 'Забота каждый день', description: 'Покорми, уложи отдохнуть или поиграй с участницами 10 раз.', matches: care('feed', 'rest', 'play') },
  w_feed: { icon: 'cake', route: 'ClubRoom', target: 5, title: 'Шеф-повар клуба', description: 'Покорми участниц 5 раз.', matches: care('feed') },
  w_mood: { icon: 'letter', route: 'ClubRoom', target: 5, title: 'Хорошее настроение', description: 'Сыграй 5 мини-игр для настроения.', matches: is('mood_game') },

  w_new_item: { icon: 'gift', route: 'Shop', target: 1, title: 'Пополнение коллекции', description: 'Открой новый предмет: купи в магазине или выбей в Радио клуба.', matches: is('item_obtained'), available: (c) => c.canGetItem },
  w_radio: { icon: 'dish', route: 'Members', target: 5, title: 'Радиоэфир', description: 'Сделай 5 круток Радио клуба.', matches: is('radio'), available: (c) => c.membersLeft > 0 },
  w_food: { icon: 'cupcake', route: 'Shop', target: 5, title: 'Полная кладовая', description: 'Купи 5 порций любой еды.', matches: is('food_bought') },
};

// `fallback` is used only when every variant is unavailable, for example when
// the player has already done all of today's care before the missions appear.
export const QUEST_SLOTS = {
  daily: [
    { slot: 'play', coins: 10, variants: ['d_runs', 'd_different_games', 'd_game_twice'] },
    { slot: 'game', coins: 15, variants: ['d_game_pass'] },
    { slot: 'skill', coins: 20, variants: ['d_three_stars', 'd_normal_pass', 'd_two_passes'] },
    { slot: 'record', coins: 20, variants: ['d_record', 'd_record_game'] },
    { slot: 'care', coins: 10, variants: ['d_feed', 'd_rest', 'd_checkin'], fallback: 'd_food_stock' },
    { slot: 'mood', coins: 10, variants: ['d_play', 'd_mood_game'], fallback: 'd_encore' },
    { slot: 'club', coins: 15, variants: ['d_food', 'd_radio', 'd_equip'] },
  ],
  weekly: [
    { slot: 'marathon', coins: 20, variants: ['w_runs', 'w_all_games', 'w_dailies'] },
    { slot: 'mastery', coins: 30, variants: ['w_stars', 'w_normal', 'w_hard'] },
    { slot: 'records', coins: 25, variants: ['w_records', 'w_record_games'] },
    { slot: 'care', coins: 25, variants: ['w_care', 'w_feed', 'w_mood'] },
    { slot: 'collection', coins: 20, variants: ['w_new_item', 'w_radio', 'w_food'] },
  ],
};

export const QUEST_TYPES = Object.keys(QUEST_SLOTS);
export const totalCoins = (type) => QUEST_SLOTS[type].reduce((sum, slot) => sum + slot.coins, 0);

// Missions for one period. `index` is the number of the day / week and drives
// the rotation; `previousCodes` are avoided so a slot does not repeat itself.
export function buildPeriodQuests(type, context, index, previousCodes = []) {
  const previous = new Set(previousCodes);
  return QUEST_SLOTS[type].map(({ slot, coins, variants, fallback }, slotIndex) => {
    // Walk the variants in order, starting one further each period, so all of
    // them come up equally often.
    const rotated = variants.map((_, step) => variants[(index + slotIndex + step) % variants.length]);
    const available = rotated.filter((code) => QUEST_TEMPLATES[code].available?.(context) ?? true);
    const code = available.find((candidate) => !previous.has(candidate)) || available[0] || fallback;
    const template = QUEST_TEMPLATES[code];
    // Each slot looks at a different game on the same day.
    const params = template.game ? { game: GAMES[(index + slotIndex) % GAMES.length] } : {};
    return { slot, code, params, target: template.target, coins, xp: coins * XP_PER_COIN };
  });
}

// Applies one event to a mission row. Returns the new progress, or null when
// the event does not move it.
export function advanceQuest(quest, event) {
  const template = QUEST_TEMPLATES[quest.code];
  if (!template?.matches(event, quest.params || {})) return null;
  // Nothing is left to win in the radio: let the player finish the mission.
  if (event.finishes) return { progress: quest.target, seen: quest.seen || [] };
  if (template.distinct) {
    const value = template.distinct(event);
    const seen = quest.seen || [];
    if (seen.includes(value)) return null;
    return { progress: Math.min(quest.target, seen.length + 1), seen: [...seen, value] };
  }
  return { progress: Math.min(quest.target, quest.progress + (event.amount || 1)), seen: [] };
}

function parse(json, fallback) {
  try { return json ? JSON.parse(json) : fallback; } catch (_) { return fallback; }
}

// Database row → what the screens need. Returns null for a mission that no
// longer exists in the catalogue.
export function describeQuest(row) {
  const template = QUEST_TEMPLATES[row.code];
  if (!template) return null;
  const params = parse(row.params, {});
  const text = (value) => (typeof value === 'function' ? value(params) : value);
  return {
    ...row,
    params,
    seen: parse(row.seen, []),
    title: text(template.title),
    description: text(template.description),
    icon: template.icon,
    route: template.route,
  };
}

export function isRecentlyCompleted(quest, now = Date.now()) {
  return quest.status === 'completed' && now - Date.parse(quest.completed_at) < COMPLETED_VISIBLE_MS;
}

export function isOpen(quest, now = Date.now()) {
  return quest.status === 'active' && Date.parse(quest.expires_at) > now;
}

// True when a set has run out (or is missing) and a new one must be created.
export function questsNeedRefresh(quests, now = Date.now()) {
  return QUEST_TYPES.some((type) => !quests.some((quest) => quest.quest_type === type && Date.parse(quest.expires_at) > now));
}

// "6 д 3 ч", "5 ч 12 мин", "меньше минуты"
export function formatTimeLeft(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return 'меньше минуты';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return hours ? `${days} д ${hours} ч` : `${days} д`;
  if (hours) return minutes % 60 ? `${hours} ч ${minutes % 60} мин` : `${hours} ч`;
  return `${minutes} мин`;
}
