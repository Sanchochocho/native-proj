const { bootGame, getClub } = require('./helpers/memoryDb');
const { DAILY_QUEST_COUNT } = require('../src/utils/constants');

async function insertQuest(db, { category = 'Study', difficulty = 'Easy', xp = 20, coins = 10, member = 'yui' } = {}) {
  const result = await db.runAsync(
    `INSERT INTO quests (title, description, category, difficulty, quest_type, status, reward_xp, reward_coins,
      focus_member_id, local_date, created_at) VALUES ('Test quest', '', ?, ?, 'custom', 'active', ?, ?, ?, '2026-12-09', '2026-12-09T10:00:00Z')`,
    category, difficulty, xp, coins, member
  );
  return result.lastInsertRowId;
}

async function finishFocus(questId, seconds) {
  const { recordQuestFocusSecond } = require('../src/services/FocusSessionService');
  let session;
  for (let i = 0; i < seconds; i += 1) session = await recordQuestFocusSecond(questId);
  return session;
}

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

describe('daily quests', () => {
  afterEach(() => jest.useRealTimers());

  test(`every day for 60 days gets ${DAILY_QUEST_COUNT} quests, <=2 per category, <=2 hard`, async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'], now: new Date(2026, 11, 1, 12) });
    const db = await bootGame();
    const { ensureDailyQuests } = require('../src/repositories/ProfileRepository');
    const { getLocalDate } = require('../src/utils/date');
    for (let day = 0; day < 60; day += 1) {
      jest.setSystemTime(new Date(2026, 11, 1 + day, 12));
      await ensureDailyQuests('yui');
      const today = getLocalDate();
      const quests = await db.getAllAsync("SELECT * FROM quests WHERE quest_type = 'daily' AND local_date = ?", today);
      expect(quests).toHaveLength(DAILY_QUEST_COUNT);
      const perCategory = {};
      quests.forEach((q) => { perCategory[q.category] = (perCategory[q.category] || 0) + 1; });
      expect(Math.max(...Object.values(perCategory))).toBeLessThanOrEqual(2);
      expect(quests.filter((q) => q.difficulty === 'Hard').length).toBeLessThanOrEqual(2);
      expect(new Set(quests.map((q) => q.title)).size).toBe(DAILY_QUEST_COUNT);
    }
  });

  test('calling ensureDailyQuests twice does not duplicate quests', async () => {
    const db = await bootGame();
    const { ensureDailyQuests } = require('../src/repositories/ProfileRepository');
    await ensureDailyQuests('yui');
    await ensureDailyQuests('yui');
    const { c } = await db.getFirstAsync("SELECT COUNT(*) AS c FROM quests WHERE quest_type = 'daily'");
    expect(c).toBe(DAILY_QUEST_COUNT);
  });

  test("yesterday's unfinished daily quests expire", async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'], now: new Date(2026, 11, 8, 12) });
    const db = await bootGame();
    jest.setSystemTime(new Date(2026, 11, 9, 12));
    const { ensureDailyQuests } = require('../src/repositories/ProfileRepository');
    await ensureDailyQuests('yui');
    const expired = await db.getAllAsync("SELECT * FROM quests WHERE local_date = '2026-12-08'");
    expect(expired.every((q) => q.status === 'expired')).toBe(true);
  });
});

describe('focus sessions and quest completion', () => {
  test('non-music quest cannot be completed without a finished focus session', async () => {
    const db = await bootGame();
    const questId = await insertQuest(db);
    const { completeQuest } = require('../src/services/QuestService');
    await expect(completeQuest(questId)).rejects.toThrow('фокус-сессию');
  });

  test('Easy focus session needs 60 recorded seconds, then rewards XP, coins and bond once', async () => {
    const db = await bootGame();
    const questId = await insertQuest(db, { difficulty: 'Easy', xp: 20, coins: 10 });
    const { startQuestFocusSession } = require('../src/services/FocusSessionService');
    const { completeQuest } = require('../src/services/QuestService');
    const session = await startQuestFocusSession(questId);
    expect(session).toMatchObject({ required_seconds: 60, elapsed_seconds: 0, status: 'active' });

    expect((await finishFocus(questId, 59)).status).toBe('active');
    await expect(completeQuest(questId)).rejects.toThrow();
    const done = await finishFocus(questId, 5);
    expect(done).toMatchObject({ status: 'completed', elapsed_seconds: 60 });

    const reward = await completeQuest(questId);
    expect(reward).toMatchObject({ xp: 20, coins: 10, bond: 5, memberId: 'yui', levelUp: false });
    expect(reward.newlyUnlocked).toContain('FIRST_QUEST');
    expect(await getClub(db)).toMatchObject({ total_xp: 20, coins: 60, total_completed_quests: 1 });
    expect(await db.getFirstAsync("SELECT bond_points FROM members WHERE id = 'yui'")).toEqual({ bond_points: 5 });

    await expect(completeQuest(questId)).rejects.toThrow('уже завершено');
    expect(await getClub(db)).toMatchObject({ total_xp: 20, coins: 60 });
  });

  test('only one focus session can be active at a time', async () => {
    const db = await bootGame();
    const first = await insertQuest(db);
    const second = await insertQuest(db, { difficulty: 'Hard' });
    const { startQuestFocusSession, cancelQuestFocusSession } = require('../src/services/FocusSessionService');
    await startQuestFocusSession(first);
    await expect(startQuestFocusSession(second)).rejects.toThrow('текущую фокус-сессию');
    await cancelQuestFocusSession(first);
    expect(await startQuestFocusSession(second)).toMatchObject({ required_seconds: 180 });
  });

  test('music quest needs a linked arcade run with >= 60%', async () => {
    const db = await bootGame();
    const questId = await insertQuest(db, { category: 'Music Practice', xp: 35, coins: 15 });
    const otherQuestId = await insertQuest(db, { category: 'Music Practice' });
    const { startQuestFocusSession } = require('../src/services/FocusSessionService');
    const { rewardArcadeRun } = require('../src/services/ArcadeService');
    const { completeQuest } = require('../src/services/QuestService');

    await expect(startQuestFocusSession(questId)).rejects.toThrow('аркады');
    const weak = await rewardArcadeRun({ gameCode: 'rhythm', score: 9, maxScore: 16, linkedQuestId: questId });
    await expect(completeQuest(questId, { arcadeSessionId: weak.sessionId })).rejects.toThrow('60%');
    const foreign = await rewardArcadeRun({ gameCode: 'rhythm', score: 16, maxScore: 16, linkedQuestId: otherQuestId });
    await expect(completeQuest(questId, { arcadeSessionId: foreign.sessionId })).rejects.toThrow('60%');
    const good = await rewardArcadeRun({ gameCode: 'rhythm', score: 10, maxScore: 16, linkedQuestId: questId });
    await expect(completeQuest(questId, { arcadeSessionId: good.sessionId })).resolves.toMatchObject({ xp: 35, coins: 15 });
  });

  test('crossing 100 XP reports a level up', async () => {
    const db = await bootGame();
    await db.runAsync('UPDATE club_state SET total_xp = 90 WHERE id = 1');
    const questId = await insertQuest(db, { xp: 20 });
    const { startQuestFocusSession } = require('../src/services/FocusSessionService');
    const { completeQuest } = require('../src/services/QuestService');
    await startQuestFocusSession(questId);
    await finishFocus(questId, 60);
    expect(await completeQuest(questId)).toMatchObject({ level: 2, levelUp: true });
  });
});
