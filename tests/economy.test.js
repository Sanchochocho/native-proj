const { bootGame, getClub, setCoins } = require('./helpers/memoryDb');

describe('arcade rewards', () => {
  test('perfect and zero scores give scaled rewards', async () => {
    const db = await bootGame();
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    expect(await rewardArcadeRun({ gameCode: 'rhythm', score: 16, maxScore: 16 })).toMatchObject({ xp: 8, coins: 5, rewarded: true, rewardedPlaysLeft: 2 });
    expect(await rewardArcadeRun({ gameCode: 'rhythm', score: 0, maxScore: 16 })).toMatchObject({ xp: 3, coins: 2, rewardedPlaysLeft: 1 });
    expect(await getClub(db)).toMatchObject({ total_xp: 11, coins: 57 });
  });

  test('only 3 rewarded runs per day, results are still saved', async () => {
    const db = await bootGame();
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    for (let i = 0; i < 3; i += 1) await rewardArcadeRun({ gameCode: 'memory', score: 5, maxScore: 5 });
    const fourth = await rewardArcadeRun({ gameCode: 'memory', score: 5, maxScore: 5 });
    expect(fourth).toMatchObject({ xp: 0, coins: 0, rewarded: false, rewardedPlaysLeft: 0 });
    expect((await db.getFirstAsync('SELECT COUNT(*) AS c FROM arcade_sessions')).c).toBe(4);
  });

  test('score is clamped to maxScore and invalid input is sanitised', async () => {
    await bootGame();
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    expect(await rewardArcadeRun({ gameCode: 'rhythm', score: 999, maxScore: 16 })).toMatchObject({ score: 16, maxScore: 16 });
    expect(await rewardArcadeRun({ gameCode: 'rhythm', score: -5, maxScore: 'abc' })).toMatchObject({ score: 0, maxScore: 1 });
  });
});

describe('shop and inventory', () => {
  test('purchase deducts coins, records transaction and unlocks FIRST_PURCHASE', async () => {
    const db = await bootGame();
    const { purchaseItem } = require('../src/services/ShopService');
    const result = await purchaseItem('pastel_ribbon');
    expect(result.newlyUnlocked).toContain('FIRST_PURCHASE');
    expect(await getClub(db)).toMatchObject({ coins: 20 });
    expect(await db.getFirstAsync("SELECT amount FROM transactions WHERE type = 'purchase'")).toEqual({ amount: -30 });
  });

  test('rejects duplicates, missing coins and locked level', async () => {
    await bootGame();
    const { purchaseItem } = require('../src/services/ShopService');
    await purchaseItem('pastel_ribbon');
    await expect(purchaseItem('pastel_ribbon')).rejects.toThrow('уже есть');
    await expect(purchaseItem('star_hairpin')).rejects.toThrow('Не хватает 20 монет');
    await expect(purchaseItem('music_badge')).rejects.toThrow('2 уровне');
    await expect(purchaseItem('unknown_item')).rejects.toThrow('недоступен');
  });

  test('equipping an item in an occupied slot replaces the previous one', async () => {
    const db = await bootGame();
    await setCoins(db, 1000);
    const { purchaseItem, equipItem, unequipItem } = require('../src/services/ShopService');
    await purchaseItem('pastel_ribbon');
    await purchaseItem('star_hairpin');
    await purchaseItem('tea_set');
    await purchaseItem('flower_pot');
    await expect(equipItem('pastel_ribbon')).rejects.toThrow('Выбери участницу');
    await equipItem('pastel_ribbon', 'yui');
    await equipItem('star_hairpin', 'yui');
    await equipItem('tea_set', 'yui'); // room items ignore the member
    await equipItem('flower_pot');
    const rows = await db.getAllAsync('SELECT item_id, is_equipped, equipped_member_id FROM inventory ORDER BY item_id');
    expect(rows).toEqual([
      { item_id: 'flower_pot', is_equipped: 1, equipped_member_id: null },
      { item_id: 'pastel_ribbon', is_equipped: 0, equipped_member_id: 'yui' },
      { item_id: 'star_hairpin', is_equipped: 1, equipped_member_id: 'yui' },
      { item_id: 'tea_set', is_equipped: 1, equipped_member_id: null },
    ]);
    await unequipItem('star_hairpin');
    expect(await db.getFirstAsync("SELECT is_equipped FROM inventory WHERE item_id = 'star_hairpin'")).toEqual({ is_equipped: 0 });
  });
});

describe('gacha (club radio)', () => {
  afterEach(() => jest.restoreAllMocks());

  test('only 1 or 10 pulls are allowed and coins are checked', async () => {
    const db = await bootGame();
    const { pullCharacters } = require('../src/services/GachaService');
    await expect(pullCharacters(3)).rejects.toThrow('одну или 10');
    await setCoins(db, 50);
    await expect(pullCharacters(10)).rejects.toThrow('Не хватает 50 монет');
  });

  test('misses increase pity and cost 10 coins each', async () => {
    const db = await bootGame();
    await setCoins(db, 100);
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const { pullCharacters } = require('../src/services/GachaService');
    const result = await pullCharacters(10);
    expect(result).toMatchObject({ coinsSpent: 100, coinsRemaining: 0, pullsSinceCharacter: 10, unlockedMembers: [] });
    expect(await db.getFirstAsync('SELECT pulls_since_character, total_pulls FROM gacha_state')).toEqual({ pulls_since_character: 10, total_pulls: 10 });
  });

  test('pity guarantees a character on the 100th pull and resets', async () => {
    const db = await bootGame();
    await db.runAsync('UPDATE gacha_state SET pulls_since_character = 99');
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const { pullCharacters } = require('../src/services/GachaService');
    const result = await pullCharacters(1);
    expect(result.unlockedMembers).toHaveLength(1);
    expect(result.pulls[0]).toMatchObject({ guaranteed: true });
    expect(result.pullsSinceCharacter).toBe(0);
    expect((await db.getFirstAsync('SELECT COUNT(*) AS c FROM members WHERE is_unlocked = 1')).c).toBe(2);
  });

  test('a 10-pull stops charging once the roster is complete', async () => {
    const db = await bootGame();
    await setCoins(db, 100);
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const { pullCharacters } = require('../src/services/GachaService');
    const result = await pullCharacters(10);
    expect(result).toMatchObject({ coinsSpent: 40, coinsRemaining: 60, allCollected: true });
    expect(result.unlockedMembers).toHaveLength(4);
    await expect(pullCharacters(1)).rejects.toThrow('весь состав');
  });
});
