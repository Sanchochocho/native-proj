import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';
import { withMemberProfile } from '../repositories/MemberRepository';
import { GACHA_BATCH_SIZE, GACHA_CHARACTER_CHANCE, GACHA_PITY_LIMIT, GACHA_PULL_COST } from '../utils/constants';

export async function pullCharacters(count = 1) {
  if (count !== 1 && count !== GACHA_BATCH_SIZE) {
    throw new Error(`Можно сделать одну или ${GACHA_BATCH_SIZE} круток за раз.`);
  }

  const db = getDatabase();
  let result;
  await db.withTransactionAsync(async () => {
    const remainingMembers = await db.getAllAsync('SELECT id, name FROM members WHERE is_unlocked = 0');
    if (!remainingMembers.length) throw new Error('Ты уже собрал весь состав клуба. Персонажей больше нет в пуле круток.');

    const club = await db.getFirstAsync('SELECT coins FROM club_state WHERE id = 1');
    const requestedCost = GACHA_PULL_COST * count;
    if ((club?.coins || 0) < requestedCost) {
      throw new Error(`Не хватает ${requestedCost - (club?.coins || 0)} монет для ${count === 1 ? 'крутки' : 'пакета из десяти круток'}.`);
    }

    const state = await db.getFirstAsync('SELECT pulls_since_character, total_pulls FROM gacha_state WHERE id = 1');
    if (!state) throw new Error('Не удалось загрузить счётчик гарантии. Перезапусти приложение.');

    let pity = state.pulls_since_character;
    let totalPulls = 0;
    const pulls = [];
    const unlockedMembers = [];

    while (pulls.length < count && remainingMembers.length) {
      totalPulls += 1;
      const nextPity = pity + 1;
      const guaranteed = nextPity >= GACHA_PITY_LIMIT;
      const getsCharacter = guaranteed || Math.random() < GACHA_CHARACTER_CHANCE;

      if (!getsCharacter) {
        pity = nextPity;
        pulls.push({ memberId: null, guaranteed: false });
        continue;
      }

      const memberIndex = Math.floor(Math.random() * remainingMembers.length);
      const [member] = remainingMembers.splice(memberIndex, 1);
      const update = await db.runAsync('UPDATE members SET is_unlocked = 1 WHERE id = ? AND is_unlocked = 0', member.id);
      if (update.changes !== 1) throw new Error('Не удалось открыть персонажа. Попробуй ещё раз.');
      unlockedMembers.push(withMemberProfile(member));
      pulls.push({ memberId: member.id, guaranteed });
      pity = 0;
    }

    const spent = totalPulls * GACHA_PULL_COST;
    const now = getIsoNow();
    if (spent > 0) {
      await db.runAsync('UPDATE club_state SET coins = coins - ?, updated_at = ? WHERE id = 1', spent, now);
      await db.runAsync(
        `INSERT INTO transactions (type, amount, description, related_id, created_at)
         VALUES ('gacha', ?, ?, NULL, ?)`,
        -spent, `Радио клуба: ${totalPulls} круток`, now
      );
      await db.runAsync(
        `UPDATE gacha_state SET pulls_since_character = ?, total_pulls = total_pulls + ?, updated_at = ? WHERE id = 1`,
        pity, totalPulls, now
      );
    }

    result = {
      pulls,
      unlockedMembers,
      pullsSinceCharacter: pity,
      totalPulls: state.total_pulls + totalPulls,
      coinsSpent: spent,
      coinsRemaining: (club?.coins || 0) - spent,
      allCollected: remainingMembers.length === 0,
    };
  });
  return result;
}
