import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';

const REQUIRED_SECONDS = { Easy: 60, Medium: 120, Hard: 180 };

export async function startQuestFocusSession(questId) {
  const db = getDatabase();
  let session;
  await db.withTransactionAsync(async () => {
    const quest = await db.getFirstAsync('SELECT status, category, difficulty FROM quests WHERE id = ?', questId);
    if (!quest || quest.status !== 'active') throw new Error('Это задание уже закрыто.');
    if (quest.category === 'Music Practice') throw new Error('Музыкальную практику нужно подтверждать результатом аркады.');
    const otherSession = await db.getFirstAsync(
      "SELECT quest_id FROM quest_focus_sessions WHERE status = 'active' AND quest_id != ? LIMIT 1", questId
    );
    if (otherSession) throw new Error('Сначала заверши или прерви текущую фокус-сессию.');
    const existing = await db.getFirstAsync('SELECT * FROM quest_focus_sessions WHERE quest_id = ?', questId);
    if (existing) {
      if (existing.status === 'completed') { session = existing; return; }
      session = existing;
      return;
    }
    await db.runAsync(
      `INSERT INTO quest_focus_sessions (quest_id, required_seconds, started_at)
       VALUES (?, ?, ?)`, questId, REQUIRED_SECONDS[quest.difficulty] || REQUIRED_SECONDS.Easy, getIsoNow()
    );
    session = await db.getFirstAsync('SELECT * FROM quest_focus_sessions WHERE quest_id = ?', questId);
  });
  return session;
}

export async function recordQuestFocusSecond(questId) {
  const db = getDatabase();
  await db.runAsync(
    `UPDATE quest_focus_sessions
     SET elapsed_seconds = MIN(required_seconds, elapsed_seconds + 1),
         status = CASE WHEN elapsed_seconds + 1 >= required_seconds THEN 'completed' ELSE 'active' END,
         completed_at = CASE WHEN elapsed_seconds + 1 >= required_seconds THEN ? ELSE NULL END
     WHERE quest_id = ? AND status = 'active'
       AND EXISTS (SELECT 1 FROM quests WHERE id = ? AND status = 'active')`,
    getIsoNow(), questId, questId
  );
  return db.getFirstAsync('SELECT * FROM quest_focus_sessions WHERE quest_id = ?', questId);
}

export async function cancelQuestFocusSession(questId) {
  await getDatabase().runAsync(
    "DELETE FROM quest_focus_sessions WHERE quest_id = ? AND status = 'active'", questId
  );
}
