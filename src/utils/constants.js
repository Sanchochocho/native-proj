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
  { id: 'yui', name: 'Юи Хирасава', shortName: 'Юи', instrument: 'Гитара / вокал', description: 'Энергичная, добрая и немного рассеянная. Обожает сладкое, музыку и весёлые занятия вместе с клубом.', accent: '#E79A73', unlockLevel: 1 },
  { id: 'mio', name: 'Мио Акияма', shortName: 'Мио', instrument: 'Бас-гитара', description: 'Спокойная, ответственная и внимательная. Любит порядок и старается доводить каждую репетицию до конца.', accent: '#8394B6', unlockLevel: 2 },
  { id: 'ritsu', name: 'Рицу Тайнака', shortName: 'Рицу', instrument: 'Барабаны', description: 'Шумная, весёлая и инициативная. Всегда готова придумать новое клубное приключение.', accent: '#D8B46C', unlockLevel: 3 },
  { id: 'tsumugi', name: 'Цумуги Котобуки', shortName: 'Муги', instrument: 'Клавишные', description: 'Добрая и заботливая. Любит создавать уютную атмосферу и устраивать чаепития.', accent: '#D9B78A', unlockLevel: 4 },
  { id: 'azusa', name: 'Адзуса Накано', shortName: 'Адзуса', instrument: 'Гитара', description: 'Серьёзная и трудолюбивая. Любит практиковаться и помогает клубу не терять музыкальную форму.', accent: '#A88AAB', unlockLevel: 5 },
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

export const QUEST_TEMPLATES = [
  { title: 'Повторить одну изученную тему', description: 'Выдели время, чтобы закрепить материал.', category: 'Study', difficulty: 'Easy' },
  { title: 'Сделать небольшую тренировку', description: 'Немного движения для хорошего настроения.', category: 'Health', difficulty: 'Medium' },
  { title: 'Практиковать музыкальный инструмент', description: 'Проведи короткую тренировку или разбор материала.', category: 'Music Practice', difficulty: 'Medium' },
  { title: 'Навести порядок на рабочем месте', description: 'Подготовь пространство для новых идей.', category: 'Daily Life', difficulty: 'Easy' },
  { title: 'Завершить большой учебный блок', description: 'Раздели большую цель на понятные шаги.', category: 'Study', difficulty: 'Hard' },
  { title: 'Создать небольшой творческий проект', description: 'Нарисуй, напиши или придумай что-нибудь новое.', category: 'Creative', difficulty: 'Hard' },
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
];

export const ACHIEVEMENTS = [
  { code: 'FIRST_QUEST', title: 'Первый шаг', description: 'Завершить первое задание.', icon: 'flag-outline' },
  { code: 'QUEST_5', title: 'Входим в ритм', description: 'Завершить 5 заданий.', icon: 'musical-notes-outline' },
  { code: 'QUEST_10', title: 'Постоянная практика', description: 'Завершить 10 заданий.', icon: 'calendar-outline' },
  { code: 'CLUB_LEVEL_3', title: 'Клуб набирает силу', description: 'Достичь 3 уровня клуба.', icon: 'trophy-outline' },
  { code: 'FIRST_PURCHASE', title: 'Новая покупка', description: 'Приобрести первый предмет.', icon: 'gift-outline' },
  { code: 'BOND_25', title: 'Становимся ближе', description: 'Накопить 25 Bond Points с любой участницей.', icon: 'heart-outline' },
];
