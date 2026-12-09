const fs = require('fs');
const path = require('path');
const { bootGame, setCoins } = require('./helpers/memoryDb');

const FAKE = { doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] };
const source = (file) => fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');

describe('member data used by the screens', () => {
  test('loaded members carry shortName and accent (club room, missions alert)', async () => {
    await bootGame({ memberId: 'yui' });
    const { loadGameData } = require('../src/repositories/GameRepository');
    const { members } = await loadGameData();
    const yui = members.find((member) => member.id === 'yui');
    expect(yui).toMatchObject({ shortName: 'Юи', accent: '#E79A73', is_unlocked: 1 });
    expect(members.every((member) => typeof member.shortName === 'string' && /^#[0-9A-F]{6}$/i.test(member.accent))).toBe(true);
  });

  test('a gacha unlock returns a full profile, so the reveal colour is valid', async () => {
    const db = await bootGame();
    await setCoins(db, 1000);
    await db.runAsync('UPDATE gacha_state SET pulls_since_character = 99 WHERE id = 1');
    const { pullCharacters } = require('../src/services/GachaService');
    const result = await pullCharacters(1);
    expect(result.unlockedMembers).toHaveLength(1);
    const [member] = result.unlockedMembers;
    expect(member.shortName).toEqual(expect.any(String));
    expect(`${member.accent}40`).toMatch(/^#[0-9A-F]{8}$/i);
  });
});

describe('achievements after club care', () => {
  beforeEach(() => jest.useFakeTimers({ ...FAKE, now: new Date(2026, 11, 9, 10, 0) }));
  afterEach(() => jest.useRealTimers());

  test('playing together up to 25 bond points unlocks BOND_25 right away', async () => {
    const db = await bootGame();
    await db.runAsync("UPDATE members SET bond_points = 22 WHERE id = 'yui'");
    const { performMemberCare } = require('../src/services/ClubCareService');
    const result = await performMemberCare('yui', 'play');
    expect(result.newlyUnlocked).toEqual(['BOND_25']);
    const row = await db.getFirstAsync("SELECT * FROM unlocked_achievements WHERE achievement_code = 'BOND_25'");
    expect(row).toBeTruthy();
  });
});

describe('screens', () => {
  test('achievements screen has a way back (stack screen without header)', () => {
    expect(source('screens/AchievementsScreen.js')).toMatch(/navigation\.goBack\(\)/);
  });

  test('music memory leaves a gap between flashes so repeated notes are visible', () => {
    const arcade = source('screens/ArcadeScreen.js');
    const showing = arcade.slice(arcade.indexOf("if (phase === 'showing')"), arcade.indexOf("if (phase === 'chord-showing')"));
    expect(showing).toMatch(/setFlashPad\(null\);\s*timerRef\.current = setTimeout/);
  });

  test('chord builder plays the round chord (array of pads), not chord[step] (a number)', () => {
    const arcade = source('screens/ArcadeScreen.js');
    const showing = arcade.slice(arcade.indexOf("if (phase === 'chord-showing')"), arcade.indexOf("if (phase === 'soundcheck-listen')"));
    expect(showing).not.toMatch(/chord\[step\]/);
    expect(showing).toMatch(/pattern\[step\]/);
    expect(showing).toMatch(/\.forEach\(\(padId\)/);
  });

  test('arcade result buttons are locked while the run is being saved', () => {
    const arcade = source('screens/ArcadeScreen.js');
    expect(arcade).toMatch(/title="ЕЩЁ РАЗ"[^>]*disabled=\{busy\}/);
    expect(arcade).toMatch(/title="В АРКАДУ"[^>]*disabled=\{busy\}/);
  });

  test('mood games no longer promise a timer or a mood that never drops', () => {
    const mood = source('screens/MoodGamesScreen.js');
    expect(mood).not.toMatch(/пару секунд/);
    expect(mood).not.toMatch(/Настроение не падает/);
  });
});
