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
}

export async function initializeDatabase() {
  const db = await openDatabase();
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(SCHEMA_SQL);
  await runMigrations(db);
  await seedStaticData(db);
  return db;
}
