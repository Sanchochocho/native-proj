import { getDatabase } from '../database/connection';
import { getIsoNow } from '../utils/date';
import { withMemberProfile } from '../repositories/MemberRepository';
import {
  CARE_FOODS, GACHA_BATCH_SIZE, GACHA_CHARACTER_CHANCE, GACHA_FOOD_CHANCE,
  GACHA_ITEM_CHANCE, GACHA_PITY_LIMIT, GACHA_PULL_COST,
} from '../utils/constants';

function chooseRandom(entries) {
  return entries[Math.floor(Math.random() * entries.length)];
}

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

    const shopItems = await db.getAllAsync('SELECT * FROM items WHERE is_active = 1 ORDER BY id');
    const ownedRows = await db.getAllAsync('SELECT item_id FROM inventory');
    const ownedItemIds = new Set(ownedRows.map((row) => row.item_id));
    const pulls = [];
    const unlockedMembers = [];
    let pity = state.pulls_since_character;
    let totalPulls = 0;
    let duplicateCoins = 0;
    const now = getIsoNow();

    // A bundle stops once the final character is found, as before. Every pull
    // before that can instead award food or a shop item without affecting pity.
    while (pulls.length < count && remainingMembers.length) {
      totalPulls += 1;
      const nextPity = pity + 1;
      const guaranteed = nextPity >= GACHA_PITY_LIMIT;
      const roll = Math.random();
      let pull = { type: 'none', memberId: null, guaranteed: false };

      if (guaranteed || roll < GACHA_CHARACTER_CHANCE) {
        const member = chooseRandom(remainingMembers);
        remainingMembers.splice(remainingMembers.indexOf(member), 1);
        const update = await db.runAsync('UPDATE members SET is_unlocked = 1 WHERE id = ? AND is_unlocked = 0', member.id);
        if (update.changes !== 1) throw new Error('Не удалось открыть персонажа. Попробуй ещё раз.');
        const fullMember = withMemberProfile(member);
        unlockedMembers.push(fullMember);
        pull = { type: 'character', memberId: member.id, member: fullMember, guaranteed };
        pity = 0;
      } else {
        pity = nextPity;
        const itemThreshold = GACHA_CHARACTER_CHANCE + GACHA_ITEM_CHANCE;
        const foodThreshold = itemThreshold + GACHA_FOOD_CHANCE;

        if (roll < itemThreshold && shopItems.length) {
          const unownedItems = shopItems.filter((item) => !ownedItemIds.has(item.id));
          const item = chooseRandom(unownedItems.length ? unownedItems : shopItems);
          const insert = await db.runAsync(
            'INSERT OR IGNORE INTO inventory (item_id, equipped_member_id, acquired_at, is_equipped) VALUES (?, NULL, ?, 0)',
            item.id, now
          );
          if (insert.changes === 1) {
            ownedItemIds.add(item.id);
            pull = {
              type: 'item', itemId: item.id, itemName: item.name,
              assetKey: item.asset_key, category: item.category, price: item.price,
            };
          } else {
            const coinsAwarded = Math.max(10, Math.round((Number(item.price) || 40) / 2));
            duplicateCoins += coinsAwarded;
            await db.runAsync('UPDATE club_state SET coins = coins + ?, updated_at = ? WHERE id = 1', coinsAwarded, now);
            await db.runAsync(
              `INSERT INTO transactions (type, amount, description, related_id, created_at)
               VALUES ('gacha_duplicate', ?, ?, ?, ?)`,
              coinsAwarded, `Дубликат: ${item.name}`, item.id, now
            );
            pull = { type: 'coins', itemId: item.id, itemName: item.name, coinsAwarded };
          }
        } else if (roll >= itemThreshold && roll < foodThreshold) {
          const food = chooseRandom(CARE_FOODS);
          await db.runAsync('INSERT OR IGNORE INTO care_food_stock (food_id, quantity) VALUES (?, 0)', food.id);
          await db.runAsync('UPDATE care_food_stock SET quantity = quantity + 1 WHERE food_id = ?', food.id);
          pull = { type: 'food', foodId: food.id, foodName: food.name, icon: food.icon, quantity: 1 };
        }
      }

      pulls.push({ ...pull, guaranteed: Boolean(pull.guaranteed) });
    }

    const spent = totalPulls * GACHA_PULL_COST;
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
      coinsRemaining: (club?.coins || 0) - spent + duplicateCoins,
      duplicateCoins,
      allCollected: remainingMembers.length === 0,
    };
  });
  return result;
}
