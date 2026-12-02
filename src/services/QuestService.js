import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';
import { applyQuestReward } from './RewardService';

export async function completeQuest(questId) {
  const db = getDatabase();
  let reward = null;
  await db.withTransactionAsync(async () => {
    const quest = await db.getFirstAsync('SELECT * FROM quests WHERE id = ?', questId);
    if (!quest || quest.status !== 'active') throw new Error('Задание уже завершено или недоступно.');
    const now = getIsoNow();
    const update = await db.runAsync(
      `UPDATE quests SET status = 'completed', completed_at = ? WHERE id = ? AND status = 'active'`, now, questId
    );
    if (update.changes !== 1) throw new Error('Задание уже закрыто. Награда не начислена повторно.');
    reward = await applyQuestReward(db, quest);
  });
  return reward;
}
