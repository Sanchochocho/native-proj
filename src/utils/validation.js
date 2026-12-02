import { CATEGORIES, DIFFICULTIES } from './constants';

export function validateQuestInput(input) {
  const title = String(input.title || '').trim();
  const description = String(input.description || '').trim();
  if (!title) throw new Error('Введите название задания.');
  if (title.length > 60) throw new Error('Название не должно быть длиннее 60 символов.');
  if (description.length > 200) throw new Error('Описание не должно быть длиннее 200 символов.');
  if (!CATEGORIES.some((category) => category.id === input.category)) throw new Error('Выбери категорию задания.');
  if (!DIFFICULTIES[input.difficulty]) throw new Error('Выбери сложность задания.');
  if (!input.focusMemberId) throw new Error('Выбери фокус-персонажа.');
  return { title, description };
}
