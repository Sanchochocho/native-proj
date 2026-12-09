const { bootGame, getClub, setCoins } = require('./helpers/memoryDb');

const FAKE = { doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] };

async function careOf(db, memberId = 'yui') {
  return db.getFirstAsync('SELECT * FROM member_care WHERE member_id = ?', memberId);
}

describe('club care (tamagotchi loop)', () => {
  beforeEach(() => jest.useFakeTimers({ ...FAKE, now: new Date(2026, 11, 9, 10, 0) }));
  afterEach(() => jest.useRealTimers());

  test('starting state: 75/75/75 and 2 onigiri in stock', async () => {
    const db = await bootGame();
    const { loadMemberCare } = require('../src/services/ClubCareService');
    const data = await loadMemberCare();
    expect(data.care).toHaveLength(1);
    expect(data.care[0]).toMatchObject({ member_id: 'yui', hunger: 75, energy: 75, mood: 75 });
    expect(data.foodStock.find((f) => f.food_id === 'club_onigiri').quantity).toBe(2);
    expect(data.dailyCheckinClaimed).toBe(false);
    expect(db).toBeTruthy();
  });

  test('needs decay over time (1 point per 90 min / 2 h / 3 h)', async () => {
    const db = await bootGame();
    const { loadMemberCare } = require('../src/services/ClubCareService');
    await loadMemberCare();
    jest.setSystemTime(new Date(2026, 11, 9, 19, 0)); // +9 hours
    await loadMemberCare();
    expect(await careOf(db)).toMatchObject({ hunger: 69, energy: 71, mood: 72 });
  });

  test('feed / rest / play once per day each', async () => {
    const db = await bootGame();
    const { loadMemberCare, performMemberCare } = require('../src/services/ClubCareService');
    await loadMemberCare();

    await expect(performMemberCare('yui', 'feed', 'strawberry_tart')).rejects.toThrow('закончилась');
    await performMemberCare('yui', 'feed', 'club_onigiri');
    await expect(performMemberCare('yui', 'feed', 'club_onigiri')).rejects.toThrow('уже был перекус');
    expect((await db.getFirstAsync("SELECT quantity FROM care_food_stock WHERE food_id = 'club_onigiri'")).quantity).toBe(1);

    await performMemberCare('yui', 'rest');
    await expect(performMemberCare('yui', 'rest')).rejects.toThrow('уже отдыхала');

    const play = await performMemberCare('yui', 'play');
    expect(play.bond).toBe(3);
    await expect(performMemberCare('yui', 'play')).rejects.toThrow('уже провели время');
    expect(await careOf(db)).toMatchObject({ hunger: 92, energy: 88, mood: 100 });
    expect(await db.getFirstAsync("SELECT bond_points FROM members WHERE id = 'yui'")).toEqual({ bond_points: 3 });

    jest.setSystemTime(new Date(2026, 11, 10, 10, 0));
    await expect(performMemberCare('yui', 'rest')).resolves.toBeTruthy();
  });

  test('care actions are only allowed for unlocked heroines and known actions', async () => {
    await bootGame();
    const { performMemberCare } = require('../src/services/ClubCareService');
    await expect(performMemberCare('mio', 'rest')).rejects.toThrow('только за участницей');
    await expect(performMemberCare('yui', 'dance')).rejects.toThrow('Неизвестное действие');
  });

  test('daily check-in gives 5 coins once per day', async () => {
    const db = await bootGame();
    const { claimDailyClubVisit } = require('../src/services/ClubCareService');
    await expect(claimDailyClubVisit()).resolves.toEqual({ coins: 5 });
    await expect(claimDailyClubVisit()).rejects.toThrow('уже отметилась');
    expect(await getClub(db)).toMatchObject({ coins: 55 });
  });

  test('buying food checks coins and clamps quantity', async () => {
    const db = await bootGame();
    const { purchaseCareFood } = require('../src/services/ClubCareService');
    const result = await purchaseCareFood('strawberry_tart', 2);
    expect(result).toMatchObject({ quantity: 2, stock: 2, spent: 18 });
    await setCoins(db, 3);
    await expect(purchaseCareFood('butter_cookie')).rejects.toThrow('Не хватает 1 монет');
    await setCoins(db, 1000);
    expect((await purchaseCareFood('butter_cookie', 500)).quantity).toBe(20);
    await expect(purchaseCareFood('pizza')).rejects.toThrow('нет в клубном магазине');
  });

  test('mood mini-game raises mood and respects the daily limit', async () => {
    const db = await bootGame();
    const { loadMemberCare, finishMemberMoodGame } = require('../src/services/ClubCareService');
    await loadMemberCare();
    await db.runAsync("UPDATE member_care SET mood = 40 WHERE member_id = 'yui'");
    const result = await finishMemberMoodGame('yui', 'star', 5, 5);
    expect(result).toMatchObject({ mood: 65, moodGain: 25, playsLeft: 2 });
    await finishMemberMoodGame('yui', 'quiz', 0, 5);
    await finishMemberMoodGame('yui', 'pairs', 1, 3);
    await expect(finishMemberMoodGame('yui', 'star', 5, 5)).rejects.toThrow('закончились');
  });
});

describe('achievements and reset', () => {
  test('BOND_25 unlocks when a heroine reaches 25 bond points', async () => {
    const db = await bootGame();
    await db.runAsync("UPDATE members SET bond_points = 25 WHERE id = 'yui'");
    const { evaluateAchievements } = require('../src/services/AchievementService');
    expect(await evaluateAchievements(db)).toEqual(['BOND_25']);
    expect(await evaluateAchievements(db)).toEqual([]);
  });

  test('resetGameData wipes progress but keeps the world-leaderboard guest account', async () => {
    const db = await bootGame({ memberId: 'mio' });
    await db.runAsync("INSERT INTO app_settings (key, value) VALUES ('world_leaderboard_auth', '{}'), ('world_leaderboard_joined', 'true')");
    const { purchaseItem } = require('../src/services/ShopService');
    await purchaseItem('pastel_ribbon');
    const { resetGameData } = require('../src/services/SettingsService');
    await resetGameData();
    expect(await db.getFirstAsync('SELECT * FROM app_profile')).toBeNull();
    for (const table of ['quests', 'inventory', 'transactions', 'member_care', 'quest_focus_sessions']) {
      expect((await db.getFirstAsync(`SELECT COUNT(*) AS c FROM ${table}`)).c).toBe(0);
    }
    const keys = (await db.getAllAsync('SELECT key FROM app_settings ORDER BY key')).map((r) => r.key);
    expect(keys).toEqual(['world_leaderboard_auth', 'world_leaderboard_joined']);
  });
});
