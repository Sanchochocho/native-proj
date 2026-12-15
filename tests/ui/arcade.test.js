// Plays every arcade game through the real ArcadeScreen: menu → countdown →
// all rounds → result, reading the target from the screen (or the sound it
// plays) the way a player would.
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import ArcadeScreen from '../../src/screens/ArcadeScreen';
import { beatConfig, mixerConfig, PADS } from '../../src/arcade/engine';

const PAD_SOUNDS = PADS.map((pad) => pad.sound);

function makeStore(overrides = {}) {
  return {
    playArcade: jest.fn(async (run) => ({
      score: run.score, maxScore: run.maxScore, sessionId: 41, xp: 8, coins: 5, difficulty: 'Лёгкая', rewarded: true,
    })),
    finishQuest: jest.fn(async () => ({ xp: 30, coins: 12, bond: 5 })),
    quests: [],
    arcadeSessions: [],
    arcadeRecords: {},
    arcadeDifficulty: 'easy',
    setArcadeDifficulty: jest.fn(async () => {}),
    settings: { sound: true, reducedAnimations: false },
    busy: false,
    ...overrides,
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  global.__sounds = [];
  global.__sound = jest.fn((name) => global.__sounds.push(name));
  global.__focused = true;
  global.__navigation = { navigate: jest.fn(), setParams: jest.fn() };
  global.__store = makeStore();
  jest.spyOn(console, 'error');
});

afterEach(() => {
  // No React warnings (act, keys, invalid props) and no crashes during play.
  expect(console.error).not.toHaveBeenCalled();
  console.error.mockRestore();
  jest.useRealTimers();
});

const advance = async (ms) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const flat = (node) => {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flat).join('');
  return flat(node.props?.children);
};
const textOf = (id) => flat(screen.getByTestId(id).props.children);
const roundIndex = () => Number(textOf('arcade-round').split('/')[0]) - 1;
const press = (pad) => fireEvent.press(screen.getByTestId(`pad-${pad}`));
const padFromSound = (name) => PAD_SOUNDS.indexOf(name);
const heardPads = () => global.__sounds.filter((name) => PAD_SOUNDS.includes(name)).map(padFromSound);

async function openGame(code, route = { params: {} }) {
  await render(<ArcadeScreen route={route} />);
  await fireEvent.press(screen.getByTestId(`arcade-game-${code}`));
  expect(screen.getByTestId('countdown')).toBeTruthy();
  expect(global.__sounds).toContain('whoosh');
  await advance(2600);
  expect(screen.queryByTestId('countdown')).toBeNull();
  expect(global.__sounds).toEqual(expect.arrayContaining(['tick', 'go']));
}

async function expectResult(code, score, maxScore) {
  await advance(1000);
  await act(async () => {});
  expect(screen.getByTestId('arcade-result')).toBeTruthy();
  expect(global.__store.playArcade).toHaveBeenCalledTimes(1);
  expect(global.__store.playArcade).toHaveBeenCalledWith(expect.objectContaining({ gameCode: code, score, maxScore }));
  await advance(1200);
  expect(textOf('result-score')).toBe(String(score));
  expect(screen.getByText('В МЕНЮ АРКАДЫ')).toBeTruthy();
}

describe('rhythm practice and speed rush', () => {
  test.each([['rhythm', 8], ['gauntlet', 12]])('%s: hitting every note on the gold line scores max', async (code, beats) => {
    await openGame(code);
    for (let beat = 0; beat < beats; beat += 1) {
      expect(roundIndex()).toBe(beat);
      const pad = PADS.findIndex((entry) => textOf('beat-target').includes(entry.name));
      await advance(beatConfig(code, beat).targetMs);
      await press(pad);
      expect(screen.getByTestId('judgement')).toBeTruthy();
      await advance(code === 'gauntlet' ? 320 : 440);
    }
    expect(global.__sounds).toContain('perfect');
    expect(global.__sounds).toContain('combo');
    await expectResult(code, beats * 2, beats * 2);
  });

  test('rhythm: fast double taps on every beat never crash (old "sound of undefined" bug)', async () => {
    await openGame('rhythm');
    for (let beat = 0; beat < 8; beat += 1) {
      const pad = PADS.findIndex((entry) => textOf('beat-target').includes(entry.name));
      await advance(beatConfig('rhythm', beat).targetMs);
      await press(pad);
      await press(pad);
      await press(pad);
      await advance(440);
    }
    await expectResult('rhythm', 16, 16);
  });

  test('rhythm: letting every note pass ends the run with 0', async () => {
    await openGame('rhythm');
    for (let beat = 0; beat < 8; beat += 1) {
      await advance(beatConfig('rhythm', beat).durationMs + 10);
      await advance(440);
    }
    await expectResult('rhythm', 0, 16);
  });
});

describe('sound detective', () => {
  test('naming each instrument by ear scores 8/8', async () => {
    await openGame('soundcheck');
    for (let round = 0; round < 8; round += 1) {
      global.__sounds.length = 0;
      await advance(1450);
      const pad = heardPads().pop();
      expect(pad).toBeGreaterThanOrEqual(0);
      await press(pad);
      await advance(900);
    }
    await expectResult('soundcheck', 8, 8);
  });

  test('replay button plays the sound again; three wrong answers end the run', async () => {
    await openGame('soundcheck');
    global.__sounds.length = 0;
    await advance(1450);
    const pad = heardPads().pop();
    await fireEvent.press(screen.getByTestId('soundcheck-replay'));
    global.__sounds.length = 0;
    await advance(1450);
    expect(heardPads().pop()).toBe(pad);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await press((pad + 1) % 4);
      if (attempt < 2) { await advance(1050); await advance(1450); }
    }
    expect(global.__sounds).toContain('lose');
    await expectResult('soundcheck', 0, 8);
  });
});

describe('chord builder', () => {
  test('rebuilding each shown chord scores 5/5 (old "undefined is not a function" bug)', async () => {
    await openGame('chord');
    for (let round = 0; round < 5; round += 1) {
      global.__sounds.length = 0;
      await advance(2050);
      const chord = [...new Set(heardPads())];
      expect(chord.length).toBe(round < 2 ? 2 : 3);
      for (const pad of chord) await press(pad); // eslint-disable-line no-await-in-loop
      await advance(900);
    }
    await expectResult('chord', 5, 5);
  });
});

describe('music memory', () => {
  test('repeating chains of 3→7 notes clears all five levels', async () => {
    await openGame('memory');
    for (let level = 0; level < 5; level += 1) {
      global.__sounds.length = 0;
      for (let step = 0; step < 300 && !screen.queryByText('ТВОЙ ХОД — ПОВТОРИ ЦЕПОЧКУ'); step += 1) await advance(25); // eslint-disable-line no-await-in-loop
      const chain = heardPads();
      expect(chain).toHaveLength(level + 3);
      for (const pad of chain) await press(pad); // eslint-disable-line no-await-in-loop
      await advance(1150);
    }
    expect(global.__sounds).toContain('levelup');
    await expectResult('memory', 5, 5);
  });

  test('two mistakes end the run with 0', async () => {
    await openGame('memory');
    for (let attempt = 0; attempt < 2; attempt += 1) {
      global.__sounds.length = 0;
      for (let step = 0; step < 300 && !screen.queryByText('ТВОЙ ХОД — ПОВТОРИ ЦЕПОЧКУ'); step += 1) await advance(25); // eslint-disable-line no-await-in-loop
      const [first] = heardPads();
      await press((first + 1) % 4);
      if (attempt === 0) await advance(1050);
    }
    await expectResult('memory', 0, 5);
  });
});

describe('mix engineer', () => {
  test('stopping the moving fader inside the gold zone scores points; all 5 rounds finish', async () => {
    await openGame('mixer');
    for (let round = 0; round < 5; round += 1) {
      const target = Number(textOf('mixer-target').replace('%', '')) / 100;
      const { periodMs } = mixerConfig(round);
      await advance(Math.round(target * (periodMs / 2)));
      await fireEvent.press(screen.getByTestId('mixer-stop'));
      await advance(200);
      expect(screen.getByTestId('judgement')).toBeTruthy();
      await advance(900);
    }
    await advance(1000);
    await act(async () => {});
    expect(screen.getByTestId('arcade-result')).toBeTruthy();
    const { score, maxScore, gameCode } = global.__store.playArcade.mock.calls[0][0];
    expect(gameCode).toBe('mixer');
    expect(maxScore).toBe(10);
    expect(score).toBeGreaterThanOrEqual(8);
  });
});

describe('leaving a game', () => {
  test.each(['rhythm', 'chord'])('%s: the exit button asks, then returns to the menu without saving', async (code) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => buttons.find((b) => b.style === 'destructive').onPress());
    await openGame(code);
    await fireEvent.press(screen.getByTestId('arcade-exit'));
    expect(alert).toHaveBeenCalled();
    expect(screen.getByTestId('arcade-game-rhythm')).toBeTruthy();
    await advance(5000);
    expect(global.__store.playArcade).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  test('the ✕ chip on the stage also exits', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => buttons.find((b) => b.style === 'destructive').onPress());
    await openGame('soundcheck');
    await fireEvent.press(screen.getByTestId('arcade-exit-chip'));
    expect(screen.getByTestId('arcade-game-mixer')).toBeTruthy();
    alert.mockRestore();
  });

  test('switching tabs mid-game aborts the run without spending a reward', async () => {
    await openGame('gauntlet');
    global.__focused = false;
    await screen.rerender(<ArcadeScreen route={{ params: {} }} />);
    expect(screen.getByTestId('arcade-interrupted')).toBeTruthy();
    await advance(20000);
    expect(global.__store.playArcade).not.toHaveBeenCalled();
  });

  test('result screen: «В меню аркады» and «Играть ещё раз» both work', async () => {
    await openGame('rhythm');
    for (let beat = 0; beat < 8; beat += 1) { await advance(beatConfig('rhythm', beat).durationMs + 10); await advance(440); }
    await expectResult('rhythm', 0, 16);
    await fireEvent.press(screen.getByTestId('arcade-again'));
    expect(screen.getByTestId('countdown')).toBeTruthy();
    await advance(2600);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => buttons.find((b) => b.style === 'destructive').onPress());
    await fireEvent.press(screen.getByTestId('arcade-exit'));
    alert.mockRestore();
    expect(screen.getByTestId('arcade-game-rhythm')).toBeTruthy();
  });
});

describe('difficulty levels', () => {
  const waitForTurn = async () => {
    for (let step = 0; step < 400 && !screen.queryByText('ТВОЙ ХОД — ПОВТОРИ ЦЕПОЧКУ'); step += 1) await advance(25); // eslint-disable-line no-await-in-loop
  };

  test('picking a level saves it, and the cards show that level’s rewards and rules', async () => {
    await render(<ArcadeScreen route={{ params: {} }} />);
    expect(textOf('arcade-reward-rhythm')).toBe('до 8 XP · 5 монет');
    await fireEvent.press(screen.getByTestId('difficulty-master'));
    expect(global.__store.setArcadeDifficulty).toHaveBeenCalledWith('master');
    global.__store.arcadeDifficulty = 'master';
    await screen.rerender(<ArcadeScreen route={{ params: {} }} />);
    expect(textOf('arcade-reward-rhythm')).toBe('до 24 XP · 15 монет');
    expect(textOf('arcade-reward-gauntlet')).toBe('до 60 XP · 36 монет');
    expect(screen.getByText(/14 тактов/)).toBeTruthy();
    expect(screen.getByText(/от 4 до 9 нот, каждый раз новая, только на слух/)).toBeTruthy();
    expect(screen.getByText(/звучат 4 инструмента подряд/)).toBeTruthy();
  });

  test('master rhythm: 14 faster beats, and the level is sent with the result', async () => {
    global.__store = makeStore({ arcadeDifficulty: 'master' });
    await openGame('rhythm');
    expect(textOf('arcade-difficulty')).toContain('МАСТЕР');
    for (let beat = 0; beat < 14; beat += 1) {
      const pad = PADS.findIndex((entry) => textOf('beat-target').includes(entry.name));
      await advance(beatConfig('rhythm', beat, 'master').targetMs);
      await press(pad);
      await advance(440);
    }
    await expectResult('rhythm', 28, 28);
    expect(global.__store.playArcade).toHaveBeenCalledWith(expect.objectContaining({ difficulty: 'master' }));
  });

  test('normal sound detective: two instruments play, name the asked one', async () => {
    global.__store = makeStore({ arcadeDifficulty: 'normal' });
    await openGame('soundcheck');
    for (let round = 0; round < 10; round += 1) {
      global.__sounds.length = 0;
      await advance(2000);
      const clip = heardPads();
      expect(clip).toHaveLength(2);
      const asked = textOf('soundcheck-question').includes('ПЕРВЫМ') ? 0 : 1;
      await press(clip[asked]);
      await advance(900);
    }
    await expectResult('soundcheck', 10, 10);
  });

  test('hard chord builder: the cards stay hidden, the chord is built by ear', async () => {
    global.__store = makeStore({ arcadeDifficulty: 'hard' });
    await openGame('chord');
    for (let round = 0; round < 7; round += 1) {
      global.__sounds.length = 0;
      expect(screen.getByText('СЛУШАЙ АККОРД — КАРТЫ СКРЫТЫ')).toBeTruthy();
      await advance(1750);
      for (const pad of [...new Set(heardPads())]) await press(pad); // eslint-disable-line no-await-in-loop
      await advance(900);
    }
    await expectResult('chord', 7, 7);
  });

  test('master memory: chains are heard only, a new chain each level, one mistake ends it', async () => {
    global.__store = makeStore({ arcadeDifficulty: 'master' });
    await openGame('memory');
    global.__sounds.length = 0;
    expect(screen.getByText('ТОЛЬКО НА СЛУХ — ЗАПОМИНАЙ')).toBeTruthy();
    await waitForTurn();
    const first = heardPads();
    expect(first).toHaveLength(4);
    for (const pad of first) await press(pad); // eslint-disable-line no-await-in-loop
    global.__sounds.length = 0;
    await advance(1150);
    await waitForTurn();
    const second = heardPads().slice(-5);
    expect(second).toHaveLength(5);
    await press((second[0] + 1) % 4);
    await expectResult('memory', 1, 6);
  });
});

test('a linked music mission is completed by a run of 60% or more', async () => {
  global.__store = makeStore({ quests: [{ id: 7, status: 'active', title: 'Разобрать сложный фрагмент' }] });
  await openGame('chord', { params: { questId: 7 } });
  for (let round = 0; round < 5; round += 1) {
    global.__sounds.length = 0;
    await advance(2050);
    for (const pad of [...new Set(heardPads())]) await press(pad); // eslint-disable-line no-await-in-loop
    await advance(900);
  }
  await expectResult('chord', 5, 5);
  expect(global.__store.playArcade).toHaveBeenCalledWith(expect.objectContaining({ linkedQuestId: 7 }));
  expect(global.__store.finishQuest).toHaveBeenCalledWith(7, { arcadeSessionId: 41 });
  expect(screen.getByText(/ВЫПОЛНЕНА/)).toBeTruthy();
});
