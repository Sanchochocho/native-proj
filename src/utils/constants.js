export const COLORS = {
  bg: '#F7F1E9',
  paper: '#FFFDF8',
  ink: '#3F3346',
  muted: '#8B7D8C',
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

export const MEMBERS = [
  { id: 'yui', name: 'Юи Хирасава', shortName: 'Юи', instrument: 'Гитара / вокал', description: 'Энергичная, добрая и немного рассеянная. Обожает сладкое, музыку и весёлые занятия вместе с клубом.', accent: '#E79A73' },
  { id: 'mio', name: 'Мио Акияма', shortName: 'Мио', instrument: 'Бас-гитара', description: 'Спокойная, ответственная и внимательная. Любит порядок и старается доводить каждую репетицию до конца.', accent: '#8394B6' },
  { id: 'ritsu', name: 'Рицу Тайнака', shortName: 'Рицу', instrument: 'Барабаны', description: 'Шумная, весёлая и инициативная. Всегда готова придумать новое клубное приключение.', accent: '#D8B46C' },
  { id: 'tsumugi', name: 'Цумуги Котобуки', shortName: 'Муги', instrument: 'Клавишные', description: 'Добрая и заботливая. Любит создавать уютную атмосферу и устраивать чаепития.', accent: '#D9B78A' },
  { id: 'azusa', name: 'Адзуса Накано', shortName: 'Адзуса', instrument: 'Гитара', description: 'Серьёзная и трудолюбивая. Любит практиковаться и помогает клубу не терять музыкальную форму.', accent: '#A88AAB' },
];

export const CATEGORIES = [
  { id: 'Study', label: 'Учёба', icon: 'book-outline' },
  { id: 'Health', label: 'Здоровье', icon: 'heart-outline' },
  { id: 'Creative', label: 'Творчество', icon: 'color-palette-outline' },
  { id: 'Daily Life', label: 'Повседневное', icon: 'home-outline' },
  { id: 'Music Practice', label: 'Музыка', icon: 'musical-notes-outline' },
];

export const DIFFICULTIES = {
  Easy: { label: 'Лёгкое', xp: 20, coins: 10, color: COLORS.mint },
  Medium: { label: 'Среднее', xp: 35, coins: 15, color: COLORS.gold },
  Hard: { label: 'Сложное', xp: 50, coins: 25, color: COLORS.rose },
};

export const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700];

export const DAILY_QUEST_COUNT = 6;
export const GACHA_PULL_COST = 10;
export const GACHA_BATCH_SIZE = 10;
export const GACHA_CHARACTER_CHANCE = 0.01;
export const GACHA_ITEM_CHANCE = 0.12;
export const GACHA_FOOD_CHANCE = 0.28;
export const GACHA_PITY_LIMIT = 100;
export const MOOD_GAMES_PER_DAY = 3;

export const CARE_FOODS = [
  { id: 'butter_cookie', name: 'Печенье', icon: '🍪', price: 4, hunger: 20, initialStock: 0 },
  { id: 'club_onigiri', name: 'Онигири', icon: '🍙', price: 6, hunger: 35, initialStock: 2 },
  { id: 'strawberry_tart', name: 'Клубничный тарт', icon: '🍰', price: 9, hunger: 55, initialStock: 0 },
];

export const MOOD_GAMES = [
  { id: 'star', title: 'Поймай звезду', icon: '🌟', description: 'Быстрая реакция: найди нужный символ в поле.' },
  { id: 'odd', title: 'Найди лишнее', icon: '🔎', description: 'Заметь один знак, который отличается от остальных.' },
  { id: 'pairs', title: 'Пары открыток', icon: '🃏', description: 'Открой пары одинаковых клубных значков.' },
  { id: 'phrase', title: 'Собери фразу', icon: '💬', description: 'Составь короткое доброе послание по словам.' },
  { id: 'count', title: 'Счёт нот', icon: '🎼', description: 'Посчитай нужные символы среди нот.' },
  { id: 'quiz', title: 'Квиз клуба', icon: '🎤', description: 'Проверь, как хорошо ты знаешь участниц.' },
];

// Base rewards for a perfect run on the easy level.
export const ARCADE_GAMES = {
  rhythm: { maxXp: 8, maxCoins: 5 },
  soundcheck: { maxXp: 9, maxCoins: 6 },
  memory: { maxXp: 12, maxCoins: 7 },
  chord: { maxXp: 14, maxCoins: 8 },
  mixer: { maxXp: 17, maxCoins: 10 },
  gauntlet: { maxXp: 20, maxCoins: 12 },
};

// Player-chosen arcade difficulty. `reward` multiplies the reward for a perfect run.
export const ARCADE_DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'master'];
export const ARCADE_DIFFICULTIES = {
  easy: { id: 'easy', label: 'Лёгкий', icon: '🌱', reward: 1, bg: '#DDF0DF', text: '#3F6B49', blurb: 'Подсветка подсказок и мягкий тайминг.' },
  normal: { id: 'normal', label: 'Нормальный', icon: '🎵', reward: 1.5, bg: '#F8E6C2', text: '#80591F', blurb: 'Длиннее, быстрее, подсказок меньше.' },
  hard: { id: 'hard', label: 'Сложный', icon: '🔥', reward: 2, bg: '#F6D5DB', text: '#8A3F52', blurb: 'Без подсветки, новая цепочка каждый уровень, аккорды на слух.' },
  master: { id: 'master', label: 'Мастер', icon: '👑', reward: 3, bg: '#3A2C42', text: '#F2C46D', blurb: 'Только на слух, жёсткий тайминг, одна ошибка — конец.' },
};

// XP and coins for a run: 40% of the easy reward for taking part, the rest
// scales with accuracy up to the difficulty multiplier, so failing a hard run
// never pays more than finishing an easy one.
export function arcadeReward(gameCode, difficulty, accuracy) {
  const base = ARCADE_GAMES[gameCode] || ARCADE_GAMES.rhythm;
  const level = ARCADE_DIFFICULTIES[difficulty] || ARCADE_DIFFICULTIES.easy;
  const ratio = Math.max(0, Math.min(1, Number(accuracy) || 0));
  const factor = 0.4 + (level.reward - 0.4) * ratio;
  return { xp: Math.round(base.maxXp * factor), coins: Math.round(base.maxCoins * factor) };
}

export const QUEST_TEMPLATES = [
  { title: 'Повторить одну изученную тему', description: 'Выдели время, чтобы закрепить материал.', category: 'Study', difficulty: 'Easy' },
  { title: 'Сделать небольшую тренировку', description: 'Немного движения для хорошего настроения.', category: 'Health', difficulty: 'Medium' },
  { title: 'Практиковать музыкальный инструмент', description: 'Проведи короткую тренировку или разбор материала.', category: 'Music Practice', difficulty: 'Medium' },
  { title: 'Навести порядок на рабочем месте', description: 'Подготовь пространство для новых идей.', category: 'Daily Life', difficulty: 'Easy' },
  { title: 'Завершить большой учебный блок', description: 'Раздели большую цель на понятные шаги.', category: 'Study', difficulty: 'Hard' },
  { title: 'Создать небольшой творческий проект', description: 'Нарисуй, напиши или придумай что-нибудь новое.', category: 'Creative', difficulty: 'Hard' },
  { title: 'Прочитать 10 страниц', description: 'Выбери книгу или учебный материал и прочитай без спешки.', category: 'Study', difficulty: 'Easy' },
  { title: 'Прогуляться 15 минут', description: 'Сделай короткий круг на свежем воздухе.', category: 'Health', difficulty: 'Easy' },
  { title: 'Разобрать сложный музыкальный фрагмент', description: 'Потренируй сложное место медленно и внимательно.', category: 'Music Practice', difficulty: 'Hard' },
  { title: 'Подготовить вещи на завтра', description: 'Собери рюкзак или одежду заранее.', category: 'Daily Life', difficulty: 'Easy' },
  { title: 'Нарисовать предмет вокруг себя', description: 'Сделай быстрый набросок, не стараясь добиться идеала.', category: 'Creative', difficulty: 'Easy' },
  { title: 'Повторить пять карточек или терминов', description: 'Проверь себя по памяти, а не перечитывай ответы.', category: 'Study', difficulty: 'Medium' },
  { title: 'Сделать разминку для спины и плеч', description: 'Потрать несколько минут на мягкую растяжку.', category: 'Health', difficulty: 'Easy' },
  { title: 'Потренировать гамму или аккорды', description: 'Выбери одну технику и сыграй её несколько раз.', category: 'Music Practice', difficulty: 'Medium' },
  { title: 'Разобрать одну небольшую зону', description: 'Наведи порядок в ящике, на полке или в папке.', category: 'Daily Life', difficulty: 'Medium' },
  { title: 'Записать три идеи', description: 'Придумай идеи для рисунка, истории, мелодии или проекта.', category: 'Creative', difficulty: 'Medium' },
  { title: 'Составить краткий конспект', description: 'Запиши главные мысли темы своими словами.', category: 'Study', difficulty: 'Medium' },
  { title: 'Выйти на короткую прогулку', description: 'Пройдись в спокойном темпе и отдохни от экрана.', category: 'Health', difficulty: 'Medium' },
  { title: 'Сыграть ровно под метроном', description: 'Выбери простой ритм и держи темп до конца упражнения.', category: 'Music Practice', difficulty: 'Medium' },
  { title: 'Освободить рабочий стол', description: 'Убери лишнее и оставь только нужное для следующего дела.', category: 'Daily Life', difficulty: 'Easy' },
  { title: 'Сделать мини-фотоисторию', description: 'Собери три кадра на одну простую тему.', category: 'Creative', difficulty: 'Medium' },
  { title: 'Решить три практических задания', description: 'Выбери короткие упражнения по текущей теме.', category: 'Study', difficulty: 'Hard' },
  { title: 'Устроить паузу без экрана', description: 'Отдохни десять минут без телефона и компьютера.', category: 'Health', difficulty: 'Easy' },
  { title: 'Сыграть короткую репетицию', description: 'Сосредоточься на чистоте и ровном темпе.', category: 'Music Practice', difficulty: 'Easy' },
  { title: 'Довести маленькое дело до конца', description: 'Выбери одно бытовое дело, которое давно откладывалось.', category: 'Daily Life', difficulty: 'Medium' },
  { title: 'Написать короткий текст', description: 'Придумай мини-историю или опиши сегодняшний день.', category: 'Creative', difficulty: 'Easy' },
];

export const ITEMS = [
  { id: 'pastel_ribbon', name: 'Пастельная лента', category: 'accessories', price: 30, requiredLevel: 1, assetKey: 'pastel_ribbon', targetType: 'member', slot: 'hair', description: 'Нежная лента для причёски.' },
  { id: 'star_hairpin', name: 'Заколка-звёздочка', category: 'accessories', price: 40, requiredLevel: 1, assetKey: 'star_hairpin', targetType: 'member', slot: 'hair', description: 'Маленькая звезда для яркого образа.' },
  { id: 'music_badge', name: 'Значок музыкального клуба', category: 'accessories', price: 45, requiredLevel: 2, assetKey: 'music_badge', targetType: 'member', slot: 'accessory', description: 'Знак принадлежности к клубу.' },
  { id: 'pick_charm', name: 'Подвеска-медиатор', category: 'accessories', price: 50, requiredLevel: 2, assetKey: 'pick_charm', targetType: 'member', slot: 'neck', description: 'Музыкальный талисман.' },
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
