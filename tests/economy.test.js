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

  test('harder difficulty pays more for the same accuracy and is saved with the run', async () => {
    const db = await bootGame();
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    const master = await rewardArcadeRun({ gameCode: 'rhythm', score: 28, maxScore: 28, difficulty: 'master' });
    expect(master).toMatchObject({ xp: 24, coins: 15, difficulty: 'Мастер', difficultyId: 'master', multiplier: 3 });
    const hard = await rewardArcadeRun({ gameCode: 'gauntlet', score: 40, maxScore: 40, difficulty: 'hard' });
    expect(hard).toMatchObject({ xp: 40, coins: 24, multiplier: 2 });
    const row = await db.getFirstAsync('SELECT difficulty FROM arcade_sessions WHERE id = ?', master.sessionId);
    expect(row.difficulty).toBe('master');
  });

  test('failing a master run never pays more than an easy run; unknown levels count as easy', async () => {
    const { arcadeReward } = require('../src/utils/constants');
    expect(arcadeReward('rhythm', 'master', 0)).toEqual(arcadeReward('rhythm', 'easy', 0));
    expect(arcadeReward('rhythm', 'master', 0.2).xp).toBeLessThanOrEqual(arcadeReward('rhythm', 'easy', 1).xp);
    ['normal', 'hard', 'master'].forEach((level, index) => {
      const easier = arcadeReward('mixer', ['easy', 'normal', 'hard'][index], 0.8);
      expect(arcadeReward('mixer', level, 0.8).xp).toBeGreaterThan(easier.xp);
    });
    await bootGame();
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    expect(await rewardArcadeRun({ gameCode: 'rhythm', score: 16, maxScore: 16, difficulty: 'cheat' })).toMatchObject({ xp: 8, difficultyId: 'easy' });
  });

  test('the chosen difficulty is remembered', async () => {
    await bootGame();
    const { saveArcadeDifficulty } = require('../src/services/SettingsService');
    const { loadGameData } = require('../src/repositories/GameRepository');
    expect((await loadGameData()).arcadeDifficulty).toBe('easy');
    await saveArcadeDifficulty('hard');
    expect((await loadGameData()).arcadeDifficulty).toBe('hard');
    await expect(saveArcadeDifficulty('impossible')).rejects.toThrow();
  });

  test('records are kept per game and difficulty', async () => {
    await bootGame();
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    const { loadGameData } = require('../src/repositories/GameRepository');
    await rewardArcadeRun({ gameCode: 'memory', score: 5, maxScore: 5, difficulty: 'easy' });
    await rewardArcadeRun({ gameCode: 'memory', score: 3, maxScore: 6, difficulty: 'master' });
    const { arcadeRecords } = await loadGameData();
    expect(arcadeRecords.memory).toEqual({ easy: 1, master: 0.5 });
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

  test('pick charm rejects a drummer and equips to a bass player', async () => {
    const db = await bootGame();
    await setCoins(db, 1000);
    await db.runAsync('UPDATE club_state SET total_xp = 100 WHERE id = 1');
    const { purchaseItem, equipItem } = require('../src/services/ShopService');
    await purchaseItem('pick_charm');

    await expect(equipItem('pick_charm', 'ritsu')).rejects.toThrow('гитаристок и басистки');
    expect(await db.getFirstAsync("SELECT is_equipped FROM inventory WHERE item_id = 'pick_charm'")).toEqual({ is_equipped: 0 });

    await equipItem('pick_charm', 'mio');
    expect(await db.getFirstAsync("SELECT is_equipped, equipped_member_id FROM inventory WHERE item_id = 'pick_charm'")).toEqual({ is_equipped: 1, equipped_member_id: 'mio' });
  });

  test('startup clears a previously saved incompatible wearer', async () => {
    const db = await bootGame();
    await setCoins(db, 1000);
    await db.runAsync('UPDATE club_state SET total_xp = 100 WHERE id = 1');
    const { purchaseItem } = require('../src/services/ShopService');
    const { seedStaticData } = require('../src/database/seed');
    await purchaseItem('pick_charm');
    await db.runAsync("UPDATE inventory SET is_equipped = 1, equipped_member_id = 'ritsu' WHERE item_id = 'pick_charm'");

    await seedStaticData(db);
    expect(await db.getFirstAsync("SELECT is_equipped, equipped_member_id FROM inventory WHERE item_id = 'pick_charm'")).toEqual({ is_equipped: 0, equipped_member_id: null });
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

  test('room backgrounds drop on their own 3% chance and go to the inventory', async () => {
    const db = await bootGame();
    await setCoins(db, 500);
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.14);
    const { pullCharacters } = require('../src/services/GachaService');
    const ids = [];
    for (let i = 0; i < 3; i += 1) {
      const { pulls: [pull] } = await pullCharacters(1);
      expect(pull).toMatchObject({ type: 'item', category: 'backgrounds' });
      ids.push(pull.itemId);
    }
    expect(ids.sort()).toEqual(['autumn_room_bg', 'evening_room_bg', 'spring_room_bg']);
    const owned = await db.getAllAsync("SELECT item_id FROM inventory WHERE item_id LIKE '%_room_bg' ORDER BY item_id");
    expect(owned.map((row) => row.item_id)).toEqual(ids);

    // Everything is owned now: a repeat turns into coins.
    const repeat = await pullCharacters(1);
    expect(repeat.pulls[0].type).toBe('coins');
    expect(repeat.duplicateCoins).toBeGreaterThanOrEqual(60);

    // Just below the background range it is an ordinary item, just above — food.
    random.mockReturnValue(0.12);
    expect((await pullCharacters(1)).pulls[0]).toMatchObject({ type: 'item' });
    expect((await pullCharacters(1)).pulls[0].category).not.toBe('backgrounds');
    random.mockReturnValue(0.17);
    expect((await pullCharacters(1)).pulls[0].type).toBe('food');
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
