// In-memory replacement for expo-sqlite built on Node's built-in SQLite.
// Implements the subset of the expo-sqlite async API used by the app.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

function normalizeParams(params) {
  if (params.length === 1 && Array.isArray(params[0])) return params[0];
  return params.map((value) => (value === undefined ? null : value));
}

function plain(row) {
  return row ? { ...row } : null;
}

function createMemoryDb() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    raw,
    async execAsync(sql) { raw.exec(sql); },
    async runAsync(sql, ...params) {
      const result = raw.prepare(sql).run(...normalizeParams(params));
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    async getFirstAsync(sql, ...params) {
      return plain(raw.prepare(sql).get(...normalizeParams(params)));
    },
    async getAllAsync(sql, ...params) {
      return raw.prepare(sql).all(...normalizeParams(params)).map(plain);
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return db;
}

// Fresh module registry + fresh database for every test.
function freshDb() {
  jest.resetModules();
  const db = createMemoryDb();
  jest.doMock('expo-sqlite', () => ({ openDatabaseAsync: async () => db }));
  return db;
}

// Boots the database and creates a player profile, like the onboarding screen.
// Missions are closed unless a test asks for them, so that their rewards do not
// mix into the coins and XP that other tests check.
async function bootGame({ nickname = 'Tester', memberId = 'yui', missions = false } = {}) {
  const db = freshDb();
  const { initializeDatabase } = require('../../src/database/init');
  await initializeDatabase();
  const { createProfile } = require('../../src/repositories/ProfileRepository');
  await createProfile(nickname, memberId);
  if (!missions) await db.runAsync("UPDATE quests SET status = 'completed', completed_at = starts_at");
  return db;
}

async function setCoins(db, coins) {
  await db.runAsync('UPDATE club_state SET coins = ? WHERE id = 1', coins);
}

async function getClub(db) {
  return db.getFirstAsync('SELECT * FROM club_state WHERE id = 1');
}

module.exports = { createMemoryDb, freshDb, bootGame, setCoins, getClub };
