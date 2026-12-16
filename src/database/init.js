import { openDatabase } from './connection';
import { QUESTS_TABLE_SQL, SCHEMA_SQL } from './schema';
import { seedStaticData } from './seed';

async function runMigrations(db) {
  const columns = await db.getAllAsync('PRAGMA table_info(members)');
  const hasUnlockColumn = columns.some((column) => column.name === 'is_unlocked');
  if (!hasUnlockColumn) {
    await db.execAsync('ALTER TABLE members ADD COLUMN is_unlocked INTEGER NOT NULL DEFAULT 0 CHECK (is_unlocked IN (0, 1));');
  }

  const version = await db.getFirstAsync('PRAGMA user_version');
  if (!version || version.user_version < 2) {
    // Character unlocks for these old saves are set by the version 4 step.
    await db.execAsync('PRAGMA user_version = 2;');
  }

  const arcadeColumns = await db.getAllAsync('PRAGMA table_info(arcade_sessions)');
  if (!arcadeColumns.some((column) => column.name === 'linked_quest_id')) {
    await db.execAsync('ALTER TABLE arcade_sessions ADD COLUMN linked_quest_id INTEGER REFERENCES quests(id) ON DELETE SET NULL;');
  }
  if (!version || version.user_version < 3) await db.execAsync('PRAGMA user_version = 3;');

  if (!version || version.user_version < 4) {
    // Keep the player's chosen starting character; level-unlocked characters
    // return to the draw pool under the new progression system.
    await db.runAsync(
      `UPDATE members SET is_unlocked = CASE
        WHEN id = COALESCE((SELECT selected_member_id FROM app_profile WHERE id = 1), 'yui') THEN 1
        ELSE 0 END`
    );
    await db.execAsync(`CREATE TABLE IF NOT EXISTS gacha_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pulls_since_character INTEGER NOT NULL DEFAULT 0 CHECK (pulls_since_character BETWEEN 0 AND 99),
      total_pulls INTEGER NOT NULL DEFAULT 0 CHECK (total_pulls >= 0),
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );`);
    await db.runAsync('INSERT OR IGNORE INTO gacha_state (id) VALUES (1)');
    await db.execAsync('PRAGMA user_version = 4;');
  }

  if (!version || version.user_version < 5) {
    const careColumns = await db.getAllAsync('PRAGMA table_info(member_care)');
    if (!careColumns.some((column) => column.name === 'mood_games_played')) {
      await db.execAsync('ALTER TABLE member_care ADD COLUMN mood_games_played INTEGER NOT NULL DEFAULT 0 CHECK (mood_games_played >= 0);');
    }
    if (!careColumns.some((column) => column.name === 'mood_games_date')) {
      await db.execAsync('ALTER TABLE member_care ADD COLUMN mood_games_date TEXT;');
    }
    await db.execAsync('PRAGMA user_version = 5;');
  }

  if (!version || version.user_version < 6) {
    const columns = await db.getAllAsync('PRAGMA table_info(arcade_sessions)');
    if (!columns.some((column) => column.name === 'difficulty')) {
      await db.execAsync("ALTER TABLE arcade_sessions ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'easy';");
    }
    await db.execAsync('PRAGMA user_version = 6;');
  }

  if (!version || version.user_version < 7) {
    // Real-life tasks with focus timers became game missions with progress. The
    // old rows have no equivalent; the completed total lives in club_state.
    await db.withTransactionAsync(async () => {
      await db.execAsync('DROP TABLE IF EXISTS quest_focus_sessions;');
      await db.execAsync('DROP TABLE IF EXISTS quests;');
      await db.execAsync(QUESTS_TABLE_SQL);
      await db.execAsync('PRAGMA user_version = 7;');
    });
  }
}

export async function initializeDatabase() {
  const db = await openDatabase();
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(SCHEMA_SQL);
  await runMigrations(db);
  await seedStaticData(db);
  return db;
}
