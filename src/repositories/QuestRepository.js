import { getDatabase } from '../database/connection';
import { getIsoNow, getLocalDate } from '../utils/date';
import { DIFFICULTIES } from '../utils/constants';
import { validateQuestInput } from '../utils/validation';

export async function createQuest(input) {
  const { title, description } = validateQuestInput(input);
  const reward = DIFFICULTIES[input.difficulty];
  await getDatabase().runAsync(
    `INSERT INTO quests (title, description, category, difficulty, quest_type, status,
      reward_xp, reward_coins, focus_member_id, local_date, created_at)
     VALUES (?, ?, ?, ?, 'custom', 'active', ?, ?, ?, ?, ?)`,
    title, description || null, input.category, input.difficulty,
    reward.xp, reward.coins, input.focusMemberId, getLocalDate(), getIsoNow()
  );
}

export async function updateQuest(id, input) {
  const { title, description } = validateQuestInput(input);
  const reward = DIFFICULTIES[input.difficulty];
  const result = await getDatabase().runAsync(
    `UPDATE quests SET title = ?, description = ?, category = ?, difficulty = ?,
     reward_xp = ?, reward_coins = ?, focus_member_id = ? WHERE id = ? AND status = 'active' AND quest_type = 'custom'`,
    title, description || null, input.category, input.difficulty, reward.xp, reward.coins, input.focusMemberId, id
  );
  if (result.changes === 0) throw new Error('Это задание нельзя изменить.');
}

export async function cancelQuest(id) {
  const result = await getDatabase().runAsync(
    `UPDATE quests SET status = 'cancelled' WHERE id = ? AND status = 'active'`, id
  );
  if (result.changes === 0) throw new Error('Задание уже закрыто или недоступно.');
}
