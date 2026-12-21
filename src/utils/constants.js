export const COLORS = {
  bg: '#F7F1E9',
  paper: '#FFFDF8',
  ink: '#3F3346',
  muted: '#6F6074',
  plum: '#5A465F',
  plumDark: '#3F3148',
  rose: '#D9879A',
  roseLight: '#F5DCE1',
  lavender: '#C9B9DD',
  lavenderLight: '#EEE8F6',
  blue: '#A9C9D9',
  blueLight: '#E5F0F4',
  mint: '#A8C7AF',
  mintLight: '#E8F1E8',
  gold: '#E9BE70',
  goldLight: '#F8EED7',
  line: '#E9DCD3',
  danger: '#C96D78',
  white: '#FFFFFF',
};

// Shape and extra colours of the shared look: every page is built from them.
export const LOOK = { radius: 16, text: COLORS.muted, dark: '#4A3755', darkDeep: '#2F2339', cream: '#FFF6E8', soft: '#DCCFE3', gold: '#F2CF7E' };

export const MEMBERS = [
  { id: 'yui', name: 'Юи Хирасава', shortName: 'Юи', instrument: 'Гитара / вокал', description: 'Энергичная, добрая и немного рассеянная. Обожает сладкое, музыку и весёлые занятия вместе с клубом.', accent: '#E79A73' },
  { id: 'mio', name: 'Мио Акияма', shortName: 'Мио', instrument: 'Бас-гитара', description: 'Спокойная, ответственная и внимательная. Любит порядок и старается доводить каждую репетицию до конца.', accent: '#8394B6' },
  { id: 'ritsu', name: 'Рицу Тайнака', shortName: 'Рицу', instrument: 'Барабаны', description: 'Шумная, весёлая и инициативная. Всегда готова придумать новое клубное приключение.', accent: '#D8B46C' },
  { id: 'tsumugi', name: 'Цумуги Котобуки', shortName: 'Муги', instrument: 'Клавишные', description: 'Добрая и заботливая. Любит создавать уютную атмосферу и устраивать чаепития.', accent: '#D9B78A' },
  { id: 'azusa', name: 'Адзуса Накано', shortName: 'Адзуса', instrument: 'Гитара', description: 'Серьёзная и трудолюбивая. Любит практиковаться и помогает клубу не терять музыкальную форму.', accent: '#A88AAB' },
];

export const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700];

export const GACHA_PULL_COST = 10;
export const GACHA_BATCH_SIZE = 10;
export const GACHA_CHARACTER_CHANCE = 0.01;
export const GACHA_ITEM_CHANCE = 0.12;
export const GACHA_BACKGROUND_CHANCE = 0.03;
export const GACHA_FOOD_CHANCE = 0.28;
export const GACHA_PITY_LIMIT = 100;
export const MOOD_GAMES_PER_DAY = 3;

export const CARE_FOODS = [
  { id: 'butter_cookie', name: 'Печенье', icon: 'cookie', price: 4, hunger: 20, initialStock: 0 },
  { id: 'club_onigiri', name: 'Онигири', icon: 'onigiri', price: 6, hunger: 35, initialStock: 2 },
  { id: 'strawberry_tart', name: 'Клубничный тарт', icon: 'cake', price: 9, hunger: 55, initialStock: 0 },
];

export const MOOD_GAMES = [
  { id: 'star', title: 'Поймай звезду', icon: 'star', description: 'Быстрая реакция: найди нужный символ в поле.' },
  { id: 'odd', title: 'Найди лишнее', icon: 'magnifier', description: 'Заметь один знак, который отличается от остальных.' },
  { id: 'pairs', title: 'Пары открыток', icon: 'cards', description: 'Открой пары одинаковых клубных значков.' },
  { id: 'phrase', title: 'Собери фразу', icon: 'speech', description: 'Составь короткое доброе послание по словам.' },
  { id: 'count', title: 'Счёт нот', icon: 'score', description: 'Посчитай нужные символы среди нот.' },
  { id: 'quiz', title: 'Квиз клуба', icon: 'mic', description: 'Проверь, как хорошо ты знаешь участниц.' },
];

// Base rewards for a perfect run on the easy level.
export const ARCADE_GAMES = {
  rhythm: { title: 'Ритм-репетиция', maxXp: 8, maxCoins: 5 },
  soundcheck: { title: 'Инструментальный детектив', maxXp: 9, maxCoins: 6 },
  memory: { title: 'Музыкальная память', maxXp: 12, maxCoins: 7 },
  chord: { title: 'Собери аккорд', maxXp: 14, maxCoins: 8 },
  mixer: { title: 'Сведение микса', maxXp: 17, maxCoins: 10 },
  gauntlet: { title: 'Скоростной раунд', maxXp: 20, maxCoins: 12 },
};

// Player-chosen arcade difficulty. `reward` multiplies the reward for a perfect run.
export const ARCADE_DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'master'];
export const ARCADE_DIFFICULTIES = {
  easy: { id: 'easy', label: 'Лёгкий', icon: 'sprout', reward: 1, bg: '#DDF0DF', text: '#3F6B49', blurb: 'Подсветка подсказок и мягкий тайминг.' },
  normal: { id: 'normal', label: 'Нормальный', icon: 'note', reward: 1.5, bg: '#F8E6C2', text: '#80591F', blurb: 'Длиннее, быстрее, подсказок меньше.' },
  hard: { id: 'hard', label: 'Сложный', icon: 'fire', reward: 2, bg: '#F6D5DB', text: '#8A3F52', blurb: 'Без подсветки, новая цепочка каждый уровень, аккорды на слух.' },
  master: { id: 'master', label: 'Мастер', icon: 'crown', reward: 3, bg: '#3A2C42', text: '#F2C46D', blurb: 'Только на слух, жёсткий тайминг, одна ошибка — конец.' },
};

// XP and coins for a run: 40% of the easy reward for taking part, the rest
// scales with accuracy up to the difficulty multiplier.
export function arcadeReward(gameCode, difficulty, accuracy) {
  const base = ARCADE_GAMES[gameCode] || ARCADE_GAMES.rhythm;
  const level = ARCADE_DIFFICULTIES[difficulty] || ARCADE_DIFFICULTIES.easy;
  const ratio = Math.max(0, Math.min(1, Number(accuracy) || 0));
  const factor = 0.4 + (level.reward - 0.4) * ratio;
  return { xp: Math.round(base.maxXp * factor), coins: Math.round(base.maxCoins * factor) };
}

export const ITEMS = [
  { id: 'pastel_ribbon', name: 'Пастельная лента', category: 'accessories', price: 30, requiredLevel: 1, assetKey: 'pastel_ribbon', targetType: 'member', slot: 'hair', description: 'Нежная лента для причёски.' },
  { id: 'star_hairpin', name: 'Заколка-звёздочка', category: 'accessories', price: 40, requiredLevel: 1, assetKey: 'star_hairpin', targetType: 'member', slot: 'hair', description: 'Маленькая звезда для яркого образа.' },
  { id: 'music_badge', name: 'Значок музыкального клуба', category: 'accessories', price: 45, requiredLevel: 2, assetKey: 'music_badge', targetType: 'member', slot: 'accessory', description: 'Знак принадлежности к клубу.' },
  { id: 'pick_charm', name: 'Подвеска-медиатор', category: 'accessories', price: 50, requiredLevel: 2, assetKey: 'pick_charm', targetType: 'member', slot: 'neck', description: 'Украшение для тех, кто играет на гитаре или бас-гитаре.', compatibleMemberIds: ['yui', 'mio', 'azusa'], compatibilityLabel: 'Только для гитаристок и басистки.' },
  { id: 'tea_set', name: 'Чайный набор', category: 'room', price: 60, requiredLevel: 1, assetKey: 'tea_set', targetType: 'room', slot: 'table', description: 'Набор для уютного чаепития.' },
  { id: 'club_poster', name: 'Постер музыкального клуба', category: 'room', price: 80, requiredLevel: 1, assetKey: 'club_poster', targetType: 'room', slot: 'wall', description: 'Украшение для стены клубной комнаты.' },
  { id: 'warm_lamp', name: 'Настольная лампа', category: 'room', price: 70, requiredLevel: 2, assetKey: 'warm_lamp', targetType: 'room', slot: 'table', description: 'Мягкий свет для вечерних репетиций.' },
  { id: 'flower_pot', name: 'Горшок с цветком', category: 'room', price: 55, requiredLevel: 1, assetKey: 'flower_pot', targetType: 'room', slot: 'floor', description: 'Немного зелени в клубной комнате.' },
  { id: 'music_stand', name: 'Пюпитр', category: 'music', price: 90, requiredLevel: 3, assetKey: 'music_stand', targetType: 'room', slot: 'floor', description: 'Удобная стойка для нот.' },
  { id: 'metronome', name: 'Метроном', category: 'music', price: 110, requiredLevel: 3, assetKey: 'metronome', targetType: 'room', slot: 'table', description: 'Помогает держать ровный ритм.' },
  { id: 'spring_room_bg', name: 'Весенняя репетиционная', category: 'backgrounds', price: 120, requiredLevel: 2, assetKey: 'spring_room_bg', targetType: 'room', slot: 'background', description: 'Солнечная комната с цветущими деревьями за окном.' },
  { id: 'evening_room_bg', name: 'Вечерняя репетиционная', category: 'backgrounds', price: 160, requiredLevel: 3, assetKey: 'evening_room_bg', targetType: 'room', slot: 'background', description: 'Звёздное небо и мягкий свет после занятий.' },
  { id: 'autumn_room_bg', name: 'Осенний закат', category: 'backgrounds', price: 145, requiredLevel: 3, assetKey: 'autumn_room_bg', targetType: 'room', slot: 'background', description: 'Тёплый вечерний свет и золотые листья за окном.' },
];

export const ACHIEVEMENTS = [
  { code: 'FIRST_QUEST', title: 'Первый шаг', description: 'Завершить первое задание.', icon: 'flag-outline' },
  { code: 'QUEST_5', title: 'Входим в ритм', description: 'Завершить 5 заданий.', icon: 'musical-notes-outline' },
  { code: 'QUEST_10', title: 'Постоянная практика', description: 'Завершить 10 заданий.', icon: 'calendar-outline' },
  { code: 'CLUB_LEVEL_3', title: 'Клуб набирает силу', description: 'Достичь 3 уровня клуба.', icon: 'trophy-outline' },
  { code: 'FIRST_PURCHASE', title: 'Новая покупка', description: 'Приобрести первый предмет.', icon: 'gift-outline' },
  { code: 'BOND_25', title: 'Становимся ближе', description: 'Накопить 25 Bond Points с любой участницей.', icon: 'heart-outline' },
];
