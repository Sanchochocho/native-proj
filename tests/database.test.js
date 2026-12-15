const { freshDb } = require('./helpers/memoryDb');
const { MEMBERS, ITEMS } = require('../src/utils/constants');

const EXPECTED_TABLES = [
  'app_profile', 'app_settings', 'arcade_sessions', 'care_food_stock', 'club_checkins', 'club_state',
  'daily_activity', 'gacha_state', 'inventory', 'items', 'member_care', 'members',
  'quests', 'transactions', 'unlocked_achievements',
];

async function tableNames(db) {
  const rows = await db.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  return rows.map((row) => row.name);
}

describe('database initialisation', () => {
  test('fresh install creates every table, seeds data and sets schema version 7', async () => {
    const db = freshDb();
    const { initializeDatabase } = require('../src/database/init');
    await initializeDatabase();
    expect(await tableNames(db)).toEqual(EXPECTED_TABLES);
    expect((await db.getFirstAsync('PRAGMA user_version')).user_version).toBe(7);
    expect((await db.getFirstAsync('SELECT COUNT(*) AS c FROM members')).c).toBe(MEMBERS.length);
    expect((await db.getFirstAsync('SELECT COUNT(*) AS c FROM items')).c).toBe(ITEMS.length);
    expect(await db.getFirstAsync('SELECT * FROM gacha_state WHERE id = 1')).toMatchObject({ pulls_since_character: 0, total_pulls: 0 });
  });

  test('initialisation is idempotent (second app launch)', async () => {
    const db = freshDb();
    const { initializeDatabase } = require('../src/database/init');
    await initializeDatabase();
    await initializeDatabase();
    expect((await db.getFirstAsync('SELECT COUNT(*) AS c FROM members')).c).toBe(MEMBERS.length);
    expect((await db.getFirstAsync('SELECT COUNT(*) AS c FROM items')).c).toBe(ITEMS.length);
  });

  test('migrates a v1 save file without losing the profile', async () => {
    const db = freshDb();
    await db.execAsync(`
      CREATE TABLE members (id TEXT PRIMARY KEY, name TEXT NOT NULL, instrument TEXT NOT NULL, bond_points INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE app_profile (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL, selected_member_id TEXT, created_at TEXT NOT NULL);
      CREATE TABLE quests (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT, category TEXT NOT NULL,
        difficulty TEXT NOT NULL, quest_type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', reward_xp INTEGER NOT NULL,
        reward_coins INTEGER NOT NULL, focus_member_id TEXT NOT NULL, local_date TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT);
      CREATE TABLE arcade_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, game_code TEXT NOT NULL, score INTEGER NOT NULL DEFAULT 0,
        max_score INTEGER NOT NULL DEFAULT 0, local_date TEXT NOT NULL, xp_awarded INTEGER NOT NULL DEFAULT 0,
        coins_awarded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
      CREATE TABLE member_care (member_id TEXT PRIMARY KEY, hunger INTEGER NOT NULL DEFAULT 75, energy INTEGER NOT NULL DEFAULT 75,
        mood INTEGER NOT NULL DEFAULT 75, hunger_updated_at TEXT NOT NULL, energy_updated_at TEXT NOT NULL, mood_updated_at TEXT NOT NULL,
        last_fed_date TEXT, last_rested_date TEXT, last_played_date TEXT);
      INSERT INTO members VALUES ('yui', 'Юи', 'Гитара', 10), ('mio', 'Мио', 'Бас', 40);
      INSERT INTO app_profile VALUES (1, 'Old player', 'mio', '2026-01-01T00:00:00.000Z');
      PRAGMA user_version = 1;
    `);
    const { initializeDatabase } = require('../src/database/init');
    await initializeDatabase();

    expect((await db.getFirstAsync('PRAGMA user_version')).user_version).toBe(7);
    expect(await db.getFirstAsync('SELECT nickname FROM app_profile')).toEqual({ nickname: 'Old player' });
    const unlocked = await db.getAllAsync('SELECT id FROM members WHERE is_unlocked = 1');
    expect(unlocked.map((row) => row.id)).toEqual(['mio']);
    expect(await db.getFirstAsync("SELECT bond_points FROM members WHERE id = 'mio'")).toEqual({ bond_points: 40 });
    const arcadeColumns = (await db.getAllAsync('PRAGMA table_info(arcade_sessions)')).map((c) => c.name);
    expect(arcadeColumns).toContain('linked_quest_id');
    expect(arcadeColumns).toContain('difficulty');
    const careColumns = (await db.getAllAsync('PRAGMA table_info(member_care)')).map((c) => c.name);
    expect(careColumns).toEqual(expect.arrayContaining(['mood_games_played', 'mood_games_date']));
  });

  test('v7 replaces real-life tasks with missions and keeps the rest of a v6 save', async () => {
    const db = freshDb();
    await db.execAsync(`
      CREATE TABLE members (id TEXT PRIMARY KEY, name TEXT NOT NULL, instrument TEXT NOT NULL, bond_points INTEGER NOT NULL DEFAULT 0, is_unlocked INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE app_profile (id INTEGER PRIMARY KEY, nickname TEXT NOT NULL, selected_member_id TEXT, created_at TEXT NOT NULL);
      CREATE TABLE club_state (id INTEGER PRIMARY KEY, total_xp INTEGER NOT NULL, coins INTEGER NOT NULL, total_completed_quests INTEGER NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE quests (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT, category TEXT NOT NULL,
        difficulty TEXT NOT NULL, quest_type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', reward_xp INTEGER NOT NULL,
        reward_coins INTEGER NOT NULL, focus_member_id TEXT NOT NULL, local_date TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT,
        FOREIGN KEY (focus_member_id) REFERENCES members(id));
      CREATE INDEX idx_quests_local_date ON quests(local_date);
      CREATE TABLE quest_focus_sessions (quest_id INTEGER PRIMARY KEY, elapsed_seconds INTEGER NOT NULL DEFAULT 0,
        required_seconds INTEGER NOT NULL, status TEXT NOT NULL, started_at TEXT NOT NULL, completed_at TEXT,
        FOREIGN KEY (quest_id) REFERENCES quests(id) ON DELETE CASCADE);
      CREATE TABLE arcade_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, game_code TEXT NOT NULL,
        linked_quest_id INTEGER REFERENCES quests(id) ON DELETE SET NULL, score INTEGER NOT NULL DEFAULT 0,
        max_score INTEGER NOT NULL DEFAULT 0, difficulty TEXT NOT NULL DEFAULT 'easy', local_date TEXT NOT NULL,
        xp_awarded INTEGER NOT NULL DEFAULT 0, coins_awarded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
      CREATE TABLE gacha_state (id INTEGER PRIMARY KEY, pulls_since_character INTEGER NOT NULL DEFAULT 0,
        total_pulls INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
      INSERT INTO members VALUES ('yui', 'Юи', 'Гитара', 10, 1), ('mio', 'Мио', 'Бас', 40, 1);
      INSERT INTO app_profile VALUES (1, 'Old player', 'mio', '2026-01-01T00:00:00.000Z');
      INSERT INTO club_state VALUES (1, 420, 77, 12, '2026-01-01T00:00:00.000Z');
      INSERT INTO quests VALUES (5, 'Прочитать 10 страниц', '', 'Study', 'Easy', 'daily', 'active', 20, 10, 'mio', '2026-12-14', 'x', NULL);
      INSERT INTO quest_focus_sessions VALUES (5, 10, 60, 'active', 'x', NULL);
      INSERT INTO arcade_sessions VALUES (1, 'chord', 5, 4, 5, 'hard', '2026-12-14', 8, 5, 'x');
      PRAGMA user_version = 6;
    `);
    const { initializeDatabase } = require('../src/database/init');
    await initializeDatabase();
    expect((await db.getFirstAsync('PRAGMA user_version')).user_version).toBe(7);
    expect(await tableNames(db)).not.toContain('quest_focus_sessions');
    expect(await db.getFirstAsync('SELECT total_xp, coins, total_completed_quests FROM club_state')).toEqual({ total_xp: 420, coins: 77, total_completed_quests: 12 });
    expect((await db.getAllAsync('SELECT id FROM members WHERE is_unlocked = 1')).map((row) => row.id).sort()).toEqual(['mio', 'yui']);
    expect(await db.getFirstAsync('SELECT linked_quest_id, score, difficulty FROM arcade_sessions')).toEqual({ linked_quest_id: null, score: 4, difficulty: 'hard' });

    const { ensureQuests, loadQuests } = require('../src/services/QuestService');
    await ensureQuests();
    expect(await loadQuests()).toHaveLength(12);
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    await expect(rewardArcadeRun({ gameCode: 'chord', score: 5, maxScore: 5, difficulty: 'hard' })).resolves.toMatchObject({ rewarded: true });
  });
});
