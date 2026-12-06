import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';
import { applyQuestReward } from './RewardService';

export async function completeQuest(questId, { arcadeSessionId = null } = {}) {
  const db = getDatabase();
  let reward = null;
  await db.withTransactionAsync(async () => {
    const quest = await db.getFirstAsync('SELECT * FROM quests WHERE id = ?', questId);
    if (!quest || quest.status !== 'active') throw new Error('Задание уже завершено или недоступно.');
    if (quest.category === 'Music Practice') {
      const session = arcadeSessionId == null ? null : await db.getFirstAsync(
        'SELECT linked_quest_id, score, max_score FROM arcade_sessions WHERE id = ?', arcadeSessionId
      );
      if (!session || Number(session.linked_quest_id) !== Number(questId) || session.score / Math.max(1, session.max_score) < 0.6) {
        throw new Error('Музыкальная миссия требует успешного результата аркады не ниже 60%.');
      }
    } else {
      const session = await db.getFirstAsync('SELECT elapsed_seconds, required_seconds, status FROM quest_focus_sessions WHERE quest_id = ?', questId);
      if (!session || session.status !== 'completed' || session.elapsed_seconds < session.required_seconds) {
        throw new Error('Сначала заверши фокус-сессию по этому заданию.');
      }
    }
    const now = getIsoNow();
    const update = await db.runAsync(
      `UPDATE quests SET status = 'completed', completed_at = ? WHERE id = ? AND status = 'active'`, now, questId
    );
    if (update.changes !== 1) throw new Error('Задание уже закрыто. Награда не начислена повторно.');
    reward = await applyQuestReward(db, quest);
  });
  return reward;
}
