import * as SQLite from 'expo-sqlite';

let database = null;

export async function openDatabase() {
  if (!database) {
    database = await SQLite.openDatabaseAsync('after-school-quest.db');
    await database.execAsync('PRAGMA journal_mode = WAL;');
    await database.execAsync('PRAGMA foreign_keys = ON;');
  }
  return database;
}

export function getDatabase() {
  if (!database) throw new Error('База данных ещё не инициализирована.');
  return database;
}
