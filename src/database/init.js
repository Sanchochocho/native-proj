import { openDatabase } from './connection';
import { SCHEMA_SQL } from './schema';
import { seedStaticData } from './seed';

async function runMigrations(db) {
  const columns = await db.getAllAsync('PRAGMA table_info(members)');
  const hasUnlockColumn = columns.some((column) => column.name === 'is_unlocked');
  if (!hasUnlockColumn) {
    await db.execAsync('ALTER TABLE members ADD COLUMN is_unlocked INTEGER NOT NULL DEFAULT 0 CHECK (is_unlocked IN (0, 1));');
  }

  const version = await db.getFirstAsync('PRAGMA user_version');
  if (!version || version.user_version < 2) {
    // Preserve the current focus character for existing saves. Other members
    // become discoverable through club progression in the new game version.
    await db.runAsync(
      `UPDATE members SET is_unlocked = CASE
        WHEN id = 'yui' OR id = (SELECT selected_member_id FROM app_profile WHERE id = 1)
          OR id IN (SELECT DISTINCT focus_member_id FROM quests) THEN 1
        ELSE 0 END`
    );
    await db.execAsync('PRAGMA user_version = 2;');
  }

  const arcadeColumns = await db.getAllAsync('PRAGMA table_info(arcade_sessions)');
  if (!arcadeColumns.some((column) => column.name === 'linked_quest_id')) {
    await db.execAsync('ALTER TABLE arcade_sessions ADD COLUMN linked_quest_id INTEGER REFERENCES quests(id) ON DELETE SET NULL;');
  }
  await db.execAsync(`CREATE TABLE IF NOT EXISTS quest_focus_sessions (
    quest_id INTEGER PRIMARY KEY,
    elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
    required_seconds INTEGER NOT NULL CHECK (required_seconds > 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
    started_at TEXT NOT NULL,
    completed_at TEXT,
    FOREIGN KEY (quest_id) REFERENCES quests(id) ON DELETE CASCADE
  );`);
  await db.execAsync("CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_focus_session ON quest_focus_sessions(status) WHERE status = 'active';");
  if (!version || version.user_version < 3) await db.execAsync('PRAGMA user_version = 3;');
}

export async function initializeDatabase() {
  const db = await openDatabase();
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(SCHEMA_SQL);
  await runMigrations(db);
  await seedStaticData(db);
  return db;
}
