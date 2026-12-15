const fs = require('fs');
const path = require('path');
const { bootGame, getClub } = require('./helpers/memoryDb');
const {
  advanceQuest, buildPeriodQuests, describeQuest, formatTimeLeft, isRecentlyCompleted, QUEST_SLOTS, QUEST_TEMPLATES, questsNeedRefresh, totalCoins,
} = require('../src/quests/catalog');

const HOUR = 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 15, 12);
const EVERYTHING = {
  canFeed: true, canRest: true, canPlay: true, canMoodGame: true, canCheckIn: true, membersLeft: 4, ownedItems: 2, canGetItem: true,
};
const NOTHING = {
  canFeed: false, canRest: false, canPlay: false, canMoodGame: false, canCheckIn: false, membersLeft: 0, ownedItems: 0, canGetItem: false,
};

const setTime = (ms) => jest.setSystemTime(new Date(ms));
const rowsOf = (db, type) => db.getAllAsync('SELECT * FROM quests WHERE quest_type = ? ORDER BY id', type);

// Leaves a single open mission, to look at one rule at a time.
async function onlyMission(db, type, code, params = {}) {
  const { target } = QUEST_TEMPLATES[code];
  await db.runAsync("UPDATE quests SET status = 'completed', completed_at = starts_at");
  await db.runAsync(
    `UPDATE quests SET code = ?, params = ?, target = ?, progress = 0, seen = '[]', status = 'active', completed_at = NULL
     WHERE id = (SELECT MIN(id) FROM quests WHERE quest_type = ?)`,
    code, JSON.stringify(params), target, type
  );
  const { id } = await db.getFirstAsync("SELECT id FROM quests WHERE status = 'active'");
  return () => db.getFirstAsync('SELECT * FROM quests WHERE id = ?', id);
}

const arcade = (gameCode, score, maxScore, difficulty = 'easy') => (
  require('../src/services/ArcadeService').rewardArcadeRun({ gameCode, score, maxScore, difficulty })
);

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'], now: T0 });
});
afterEach(() => jest.useRealTimers());

describe('onboarding profile', () => {
  test('creates profile with 50 starter coins and only the chosen heroine unlocked', async () => {
    const db = await bootGame({ nickname: '  Sana  ', memberId: 'mio' });
    expect(await db.getFirstAsync('SELECT nickname, selected_member_id FROM app_profile')).toEqual({ nickname: 'Sana', selected_member_id: 'mio' });
    expect(await getClub(db)).toMatchObject({ coins: 50, total_xp: 0 });
    const unlocked = await db.getAllAsync('SELECT id FROM members WHERE is_unlocked = 1');
    expect(unlocked.map((m) => m.id)).toEqual(['mio']);
  });

  test('empty nickname falls back to Player', async () => {
    const db = await bootGame({ nickname: '   ' });
    expect(await db.getFirstAsync('SELECT nickname FROM app_profile')).toEqual({ nickname: 'Player' });
  });
});

describe('mission catalogue', () => {
  test('7 daily missions give exactly 100 coins, weekly ones slightly more', () => {
    expect(QUEST_SLOTS.daily).toHaveLength(7);
    expect(totalCoins('daily')).toBe(100);
    expect(totalCoins('weekly')).toBe(120);
  });

  test.each([['everything is available', EVERYTHING], ['nothing is available', NOTHING]])('two years of sets are valid when %s', (_name, context) => {
    for (const type of ['daily', 'weekly']) {
      let previous = [];
      const used = new Set();
      for (let index = 20000; index < 20730; index += 1) {
        const set = buildPeriodQuests(type, context, index, previous);
        expect(set).toHaveLength(QUEST_SLOTS[type].length);
        expect(set.reduce((sum, quest) => sum + quest.coins, 0)).toBe(totalCoins(type));
        expect(new Set(set.map((quest) => quest.code)).size).toBe(set.length);
        const games = set.map((quest) => quest.params.game).filter(Boolean);
        expect(new Set(games).size).toBe(games.length);
        for (const quest of set) {
          const fallback = QUEST_SLOTS[type].some((slot) => slot.fallback === quest.code);
          if (!fallback) expect(QUEST_TEMPLATES[quest.code].available?.(context) ?? true).toBe(true);
          used.add(quest.code);
        }
        // A slot with a choice never repeats itself two periods in a row.
        if (context === EVERYTHING) {
          QUEST_SLOTS[type].forEach((slot, i) => { if (slot.variants.length > 1) expect(previous[i]).not.toBe(set[i].code); });
        }
        previous = set.map((quest) => quest.code);
      }
      if (context === EVERYTHING) expect([...used].sort()).toEqual(QUEST_SLOTS[type].flatMap((slot) => slot.variants).sort());
    }
  });

  test('every mission has texts without gaps and leads to a registered screen', () => {
    const nav = ['RootNavigator.js', 'MainTabs.js'].map((f) => fs.readFileSync(path.join(__dirname, '../src/navigation', f), 'utf8')).join('\n');
    const routes = [...nav.matchAll(/\.Screen name="(\w+)"/g)].map((m) => m[1]);
    for (const [code, template] of Object.entries(QUEST_TEMPLATES)) {
      const quest = describeQuest({ code, params: template.game ? '{"game":"chord"}' : '{}', seen: '[]' });
      for (const text of [quest.title, quest.description, quest.icon]) {
        expect(typeof text).toBe('string');
        expect(text).not.toMatch(/undefined|null|Аркада»/);
      }
      if (quest.route) expect(routes).toContain(quest.route);
    }
    expect(describeQuest({ code: 'removed_mission' })).toBeNull();
  });

  test('distinct missions count each game once', () => {
    const quest = { code: 'd_different_games', target: 3, progress: 1, seen: ['chord'], params: {} };
    const run = (game) => ({ type: 'arcade_run', game, ratio: 0.5, difficulty: 'easy' });
    expect(advanceQuest(quest, run('chord'))).toBeNull();
    expect(advanceQuest(quest, run('mixer'))).toEqual({ progress: 2, seen: ['chord', 'mixer'] });
  });

  test('formatTimeLeft', () => {
    expect([7 * 24 * HOUR, 25 * HOUR, 24 * HOUR - 1, 5 * HOUR, 12 * 60000, 59000, -5].map(formatTimeLeft))
      .toEqual(['7 д', '1 д 1 ч', '23 ч 59 мин', '5 ч', '12 мин', 'меньше минуты', 'меньше минуты']);
  });
});

describe('periods', () => {
  test('daily missions last exactly 24 hours and weekly ones 168', async () => {
    const db = await bootGame({ missions: true });
    const { ensureQuests, loadQuests } = require('../src/services/QuestService');
    const daily = await rowsOf(db, 'daily');
    const weekly = await rowsOf(db, 'weekly');
    expect(daily).toHaveLength(7);
    expect(weekly).toHaveLength(5);
    daily.forEach((q) => expect(Date.parse(q.expires_at) - T0).toBe(24 * HOUR));
    weekly.forEach((q) => expect(Date.parse(q.expires_at) - T0).toBe(168 * HOUR));

    setTime(T0 + 24 * HOUR - 1);
    expect(questsNeedRefresh(await loadQuests())).toBe(false);
    await ensureQuests();
    expect(await rowsOf(db, 'daily')).toEqual(daily);

    setTime(T0 + 24 * HOUR);
    expect(questsNeedRefresh(await loadQuests())).toBe(true);
    await ensureQuests();
    const next = await rowsOf(db, 'daily');
    expect(next).toHaveLength(7);
    expect(next.every((q) => Date.parse(q.starts_at) === T0 + 24 * HOUR && q.status === 'active')).toBe(true);
    expect(await rowsOf(db, 'weekly')).toEqual(weekly);

    setTime(T0 + 168 * HOUR);
    await ensureQuests();
    const nextWeek = await rowsOf(db, 'weekly');
    expect(nextWeek).toHaveLength(5);
    expect(nextWeek.map((q) => q.code)).not.toEqual(weekly.map((q) => q.code));
  });

  test('after days without opening the app the schedule keeps its hour', async () => {
    const db = await bootGame({ missions: true });
    const { ensureQuests } = require('../src/services/QuestService');
    setTime(T0 + 76 * HOUR);
    await ensureQuests();
    await ensureQuests();
    const daily = await rowsOf(db, 'daily');
    expect(daily).toHaveLength(7);
    expect(Date.parse(daily[0].expires_at)).toBe(T0 + 96 * HOUR);
  });

  test('a device clock moved far back does not freeze the missions', async () => {
    const db = await bootGame({ missions: true });
    const { ensureQuests } = require('../src/services/QuestService');
    setTime(T0 - 30 * 24 * HOUR);
    await ensureQuests();
    const daily = await rowsOf(db, 'daily');
    expect(daily).toHaveLength(7);
    expect(Date.parse(daily[0].expires_at)).toBe(T0 - 29 * 24 * HOUR);
  });

  test('a completed mission stays visible for a day, also after the set has changed', async () => {
    const db = await bootGame({ missions: true });
    const { ensureQuests, loadQuests } = require('../src/services/QuestService');
    setTime(T0 + 20 * HOUR);
    await db.runAsync("UPDATE quests SET status = 'completed', completed_at = ? WHERE id = (SELECT MIN(id) FROM quests)", new Date().toISOString());
    const visible = async () => (await loadQuests()).filter((q) => isRecentlyCompleted(q)).length;
    setTime(T0 + 25 * HOUR);
    await ensureQuests();
    expect(await visible()).toBe(1);
    expect(await rowsOf(db, 'daily')).toHaveLength(8);
    setTime(T0 + 44 * HOUR);
    expect(await visible()).toBe(0);
    setTime(T0 + 48 * HOUR);
    await ensureQuests();
    expect(await rowsOf(db, 'daily')).toHaveLength(7);
  });

  test('an action after the deadline counts for the new set, not the old one', async () => {
    const db = await bootGame({ missions: true });
    setTime(T0 + 24 * HOUR + 1000);
    await arcade('rhythm', 1, 10);
    const daily = await rowsOf(db, 'daily');
    expect(daily).toHaveLength(7);
    expect(daily.every((q) => Date.parse(q.starts_at) === T0 + 24 * HOUR)).toBe(true);
  });
});

describe('progress and rewards', () => {
  test('a mission completes by itself and pays once', async () => {
    const db = await bootGame({ missions: true });
    const mission = await onlyMission(db, 'daily', 'd_encore');
    const reward = await mission();
    const first = await arcade('rhythm', 8, 16);
    expect(first.missions.completed).toEqual([]);
    expect(await mission()).toMatchObject({ progress: 1, status: 'active' });
    const second = await arcade('rhythm', 8, 16);
    expect(second.missions.completed).toEqual([expect.objectContaining({ title: 'Выход на бис', coins: reward.reward_coins, xp: reward.reward_xp })]);
    expect(second.missions.newlyUnlocked).toContain('FIRST_QUEST');
    expect(await mission()).toMatchObject({ progress: 2, status: 'completed' });
    const third = await arcade('rhythm', 8, 16);
    expect(third.missions.completed).toEqual([]);
    expect(await getClub(db)).toMatchObject({
      coins: 50 + first.coins + second.coins + third.coins + reward.reward_coins,
      total_xp: first.xp + second.xp + third.xp + reward.reward_xp,
      total_completed_quests: 1,
    });
    expect(await db.getFirstAsync("SELECT bond_points FROM members WHERE id = 'yui'")).toEqual({ bond_points: 5 });
  });

  test('a run with zero points does not count', async () => {
    const db = await bootGame({ missions: true });
    const mission = await onlyMission(db, 'daily', 'd_encore');
    await arcade('rhythm', 0, 16);
    expect(await mission()).toMatchObject({ progress: 0 });
  });

  test('exam missions need 60% in the named game, difficulty missions the right level', async () => {
    const db = await bootGame({ missions: true });
    let mission = await onlyMission(db, 'daily', 'd_game_pass', { game: 'chord' });
    await arcade('mixer', 10, 10);
    await arcade('chord', 5, 10);
    expect(await mission()).toMatchObject({ status: 'active', progress: 0 });
    await arcade('chord', 6, 10);
    expect(await mission()).toMatchObject({ status: 'completed' });

    mission = await onlyMission(db, 'daily', 'd_normal_pass');
    await arcade('chord', 10, 10, 'easy');
    expect(await mission()).toMatchObject({ status: 'active' });
    await arcade('chord', 6, 10, 'hard');
    expect(await mission()).toMatchObject({ status: 'completed' });
  });

  test('records: first result from 60%, then strictly better, or another perfect run', async () => {
    const db = await bootGame({ missions: true });
    const mission = await onlyMission(db, 'weekly', 'w_records');
    const steps = [
      ['rhythm', 5, 10, 'easy', 0], // a weak first result is not a record
      ['rhythm', 5, 10, 'easy', 0], // a repeat is not a record
      ['rhythm', 6, 10, 'easy', 1],
      ['rhythm', 6, 10, 'hard', 2], // each difficulty has its own record
      ['rhythm', 10, 10, 'easy', 3],
      ['rhythm', 9, 10, 'easy', 3],
      ['rhythm', 10, 10, 'easy', 4], // 100% cannot be beaten, so it counts again
    ];
    for (const [game, score, max, level, progress] of steps) {
      await arcade(game, score, max, level);
      expect(await mission()).toMatchObject({ progress });
    }
  });

  test('care, shop, check-in, mood games and equipment move their missions', async () => {
    const db = await bootGame({ missions: true });
    const care = require('../src/services/ClubCareService');
    const shop = require('../src/services/ShopService');
    await care.loadMemberCare(); // the app does this on start: starter food
    await db.runAsync('UPDATE club_state SET coins = 500 WHERE id = 1');
    const cases = [
      ['d_feed', () => care.performMemberCare('yui', 'feed', 'club_onigiri')],
      ['d_rest', () => care.performMemberCare('yui', 'rest')],
      ['d_play', () => care.performMemberCare('yui', 'play')],
      ['d_checkin', () => care.claimDailyClubVisit()],
      ['d_food_stock', () => care.purchaseCareFood('butter_cookie', 2)],
      ['w_new_item', () => shop.purchaseItem('pastel_ribbon')],
      ['d_equip', () => shop.equipItem('pastel_ribbon', 'yui')],
      ['d_mood_game', async () => {
        await db.runAsync('UPDATE member_care SET mood = 40');
        return care.finishMemberMoodGame('yui', 'quiz', 3, 5);
      }],
    ];
    for (const [code, act] of cases) {
      const mission = await onlyMission(db, code[0] === 'w' ? 'weekly' : 'daily', code);
      const result = await act();
      expect([code, result.missions.completed.length, (await mission()).status]).toEqual([code, 1, 'completed']);
    }
  });

  test('radio pulls count one by one, and a full team finishes the radio mission', async () => {
    const db = await bootGame({ missions: true });
    const { pullCharacters } = require('../src/services/GachaService');
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.99);
    await db.runAsync('UPDATE club_state SET coins = 500 WHERE id = 1');
    const mission = await onlyMission(db, 'weekly', 'w_radio');
    await pullCharacters(1);
    expect(await mission()).toMatchObject({ progress: 1 });
    await db.runAsync("UPDATE members SET is_unlocked = 1 WHERE id != 'azusa'");
    random.mockReturnValue(0);
    const result = await pullCharacters(1);
    expect(result).toMatchObject({ allCollected: true });
    expect(await mission()).toMatchObject({ progress: 5, status: 'completed' });
    expect(result.coinsRemaining).toBe((await getClub(db)).coins);
    random.mockRestore();
  });

  test('all seven daily missions pay 100 coins and 200 XP and move the weekly discipline mission', async () => {
    const db = await bootGame({ missions: true });
    await db.runAsync("UPDATE quests SET status = 'completed', completed_at = starts_at WHERE quest_type = 'weekly'");
    await db.runAsync(`UPDATE quests SET code = 'w_dailies', target = 7, status = 'active', completed_at = NULL
      WHERE id = (SELECT MIN(id) FROM quests WHERE quest_type = 'weekly')`);
    await db.runAsync("UPDATE quests SET code = 'd_encore', target = 1 WHERE quest_type = 'daily'");
    const { missions } = await arcade('rhythm', 5, 10);
    const daily = missions.completed.filter((q) => q.type === 'daily');
    expect(daily).toHaveLength(7);
    expect(daily.reduce((sum, q) => sum + q.coins, 0)).toBe(100);
    expect(daily.reduce((sum, q) => sum + q.xp, 0)).toBe(200);
    expect(missions.completed.filter((q) => q.type === 'weekly')).toHaveLength(1);
    expect(missions.levelUp).toBeGreaterThan(1);
  });

  test('a failed action leaves missions untouched', async () => {
    const db = await bootGame({ missions: true });
    const mission = await onlyMission(db, 'daily', 'd_food');
    const { purchaseCareFood } = require('../src/services/ClubCareService');
    await expect(purchaseCareFood('strawberry_tart', 20)).rejects.toThrow('Не хватает');
    expect(await mission()).toMatchObject({ progress: 0, status: 'active' });
  });

  // A new player with one heroine and only the starter coins.
  test('every daily set of a month can be completed in one day', async () => {
    for (let day = 0; day < 30; day += 1) {
      setTime(T0 + day * 24 * HOUR);
      const db = await bootGame({ missions: true });
      const care = require('../src/services/ClubCareService');
      const { pullCharacters } = require('../src/services/GachaService');
      await care.loadMemberCare();
      for (const game of ['rhythm', 'soundcheck', 'memory', 'chord', 'mixer', 'gauntlet']) {
        await arcade(game, 10, 10, 'normal');
        await arcade(game, 10, 10, 'normal');
      }
      await care.claimDailyClubVisit();
      await care.performMemberCare('yui', 'feed', 'club_onigiri');
      await care.performMemberCare('yui', 'rest');
      await care.performMemberCare('yui', 'play');
      await db.runAsync('UPDATE member_care SET mood = 80');
      await care.finishMemberMoodGame('yui', 'quiz', 3, 5);
      await care.purchaseCareFood('butter_cookie', 2);
      await pullCharacters(1);
      const left = await db.getAllAsync("SELECT code FROM quests WHERE quest_type = 'daily' AND status = 'active'");
      expect([day, left]).toEqual([day, []]);
    }
  });
});
