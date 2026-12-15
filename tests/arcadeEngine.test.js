const {
  arcadeReducer, beatConfig, createRun, currentTarget, DIFFICULTY_IDS, GAME_CODES, GAME_RULES, judgeBeat, judgeMix,
  mixerConfig, PADS, rulesFor, starsFor,
} = require('../src/arcade/engine');
const { ARCADE_DIFFICULTY_ORDER, ARCADE_GAMES } = require('../src/utils/constants');

function seeded(seed = 7) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const wrongPad = (pad) => (pad + 1) % 4;

function start(code, seed, difficulty) {
  const run = createRun(code, seeded(seed), difficulty);
  return arcadeReducer(run, { type: 'START', token: run.token });
}

const advance = (state) => arcadeReducer(state, { type: 'ADVANCE', token: state.token });

// The move a flawless player makes in the current phase.
function perfectMove(code) {
  return (s) => {
    const { phase } = s;
    if (phase === 'beat') return arcadeReducer(s, { type: 'TAP', pad: s.rounds[s.round], elapsedMs: beatConfig(code, s.round, s.difficulty).targetMs });
    if (phase === 'show' && code === 'memory') return arcadeReducer(s, { type: 'SHOW_STEP', token: s.token });
    if (phase === 'input') return arcadeReducer(s, { type: 'TAP', pad: s.sequence[s.inputIndex] });
    if (phase === 'listen') return arcadeReducer(s, { type: 'LISTEN_DONE', token: s.token });
    if (phase === 'answer') return arcadeReducer(s, { type: 'TAP', pad: s.rounds[s.round] });
    if (phase === 'show') return arcadeReducer(s, { type: 'SHOW_DONE', token: s.token });
    if (phase === 'build') return arcadeReducer(s, { type: 'TAP', pad: s.rounds[s.round].find((p) => !s.selection.includes(p)) });
    if (phase === 'sweep') return arcadeReducer(s, { type: 'STOP', value: s.rounds[s.round] });
    return advance(s);
  };
}

// Plays a run to the end with a strategy; asserts the state never goes out of range.
function play(code, decide, seed = 3, difficulty) {
  let state = start(code, seed, difficulty);
  for (let guard = 0; guard < 500 && state.phase !== 'done'; guard += 1) {
    expect(state.round).toBeLessThan(state.totalRounds);
    if (code !== 'mixer' && code !== 'memory') expect(PADS[currentTarget(state)] || Array.isArray(currentTarget(state))).toBeTruthy();
    state = decide(state);
  }
  expect(state.phase).toBe('done');
  expect(state.score).toBeGreaterThanOrEqual(0);
  expect(state.score).toBeLessThanOrEqual(state.maxScore);
  return state;
}

describe('difficulty levels', () => {
  test('every game has rules and a base reward for every difficulty', () => {
    expect(DIFFICULTY_IDS).toEqual(ARCADE_DIFFICULTY_ORDER);
    GAME_CODES.forEach((code) => {
      expect(ARCADE_GAMES[code]).toBeDefined();
      DIFFICULTY_IDS.forEach((level) => expect(rulesFor(code, level).maxScore).toBeGreaterThan(0));
    });
  });

  test('easy keeps the original scores (16 / 8 / 5 / 10 / 5 / 24)', () => {
    expect(GAME_CODES.map((code) => GAME_RULES[code].maxScore)).toEqual([16, 24, 8, 5, 10, 5]);
  });

  test.each(GAME_CODES)('%s: each level is at least as long and as strict as the one before', (code) => {
    for (let i = 1; i < DIFFICULTY_IDS.length; i += 1) {
      const easier = rulesFor(code, DIFFICULTY_IDS[i - 1]);
      const harder = rulesFor(code, DIFFICULTY_IDS[i]);
      expect(harder.rounds).toBeGreaterThanOrEqual(easier.rounds);
      if (easier.maxStrikes) expect(harder.maxStrikes).toBeLessThanOrEqual(easier.maxStrikes);
      if (harder.goodMs) expect(harder.goodMs).toBeLessThan(easier.goodMs);
      if (harder.beatMs) expect(harder.beatMs).toBeLessThan(easier.beatMs);
      if (harder.good) expect(harder.good).toBeLessThan(easier.good);
    }
  });

  test('unknown difficulty falls back to easy', () => {
    expect(createRun('rhythm', seeded(1), 'nightmare').difficulty).toBe('easy');
    expect(rulesFor('memory', undefined)).toEqual(rulesFor('memory', 'easy'));
  });

  test('harder rhythm loses the lit-pad hint and has tighter windows', () => {
    expect(rulesFor('rhythm', 'easy').hint).toBe(true);
    expect(rulesFor('rhythm', 'hard').hint).toBe(false);
    const easy = beatConfig('rhythm', 0, 'easy');
    const master = beatConfig('rhythm', 0, 'master');
    expect(master.durationMs).toBeLessThan(easy.durationMs);
    // A tap 100 ms off is "perfect" on easy but not on master.
    expect(judgeBeat('rhythm', 0, easy.targetMs + 100, 'easy').kind).toBe('perfect');
    expect(judgeBeat('rhythm', 0, master.targetMs + 100, 'master').kind).not.toBe('perfect');
  });

  test('mixer: faster sweep and narrower gold band on master', () => {
    expect(mixerConfig(0, 'master').periodMs).toBeLessThan(mixerConfig(0, 'easy').periodMs);
    expect(judgeMix(0, 0.5, 0.535, 'easy').kind).toBe('perfect');
    expect(judgeMix(0, 0.5, 0.535, 'master').kind).not.toBe('perfect');
  });

  test.each(DIFFICULTY_IDS)('%s: a flawless player reaches the max score in every game', (level) => {
    GAME_CODES.forEach((code) => {
      const final = play(code, perfectMove(code), 5, level);
      expect(final.difficulty).toBe(level);
      expect(final.score).toBe(final.maxScore);
    });
  });
});

describe('harder memory', () => {
  const showAll = (s) => {
    let next = s;
    while (next.phase === 'show') next = arcadeReducer(next, { type: 'SHOW_STEP', token: next.token });
    return next;
  };

  test('normal: chains grow 4 → 9 over 6 levels', () => {
    const lengths = [];
    const final = play('memory', (s) => {
      if (s.phase === 'show' && s.showIndex === 0) lengths.push(s.sequence.length);
      return perfectMove('memory')(s);
    }, 3, 'normal');
    expect(final.score).toBe(6);
    expect(lengths).toEqual([4, 5, 6, 7, 8, 9]);
  });

  test('hard: every level is a brand-new chain, not the old one plus a note', () => {
    let s = showAll(start('memory', 21, 'hard'));
    let changedPrefix = 0;
    for (let level = 0; level < 5; level += 1) {
      const chain = s.sequence;
      chain.forEach((pad) => { s = arcadeReducer(s, { type: 'TAP', pad }); });
      s = showAll(advance(s));
      expect(s.sequence).toHaveLength(chain.length + 1);
      if (s.sequence.slice(0, chain.length).join() !== chain.join()) changedPrefix += 1;
    }
    expect(changedPrefix).toBeGreaterThan(0);
  });

  test('master: one mistake ends the run', () => {
    let s = showAll(start('memory', 4, 'master'));
    s = arcadeReducer(s, { type: 'TAP', pad: wrongPad(s.sequence[0]) });
    expect(s.phase).toBe('done');
  });
});

describe('harder sound detective', () => {
  test.each(['normal', 'hard', 'master'])('%s: the clip has distinct instruments and the answer at the asked slot', (level) => {
    const { clip: size } = rulesFor('soundcheck', level);
    for (let seed = 1; seed < 30; seed += 1) {
      const run = createRun('soundcheck', seeded(seed), level);
      run.clips.forEach(({ clip, ask }, round) => {
        expect(clip).toHaveLength(size);
        expect(new Set(clip).size).toBe(size);
        expect(clip[ask]).toBe(run.rounds[round]);
      });
    }
  });

  test('master has no replays and a single life', () => {
    let s = arcadeReducer(start('soundcheck', 2, 'master'), { type: 'LISTEN_DONE', token: 1 });
    expect(arcadeReducer(s, { type: 'REPLAY' })).toBe(s);
    s = arcadeReducer(s, { type: 'TAP', pad: wrongPad(s.rounds[0]) });
    expect(s.phase).toBe('done');
  });
});

describe('harder chord builder', () => {
  test('hard and master play the chord by ear only and allow fewer mistakes', () => {
    expect(rulesFor('chord', 'easy').blind).toBe(false);
    expect(rulesFor('chord', 'hard').blind).toBe(true);
    expect(rulesFor('chord', 'master').maxStrikes).toBe(1);
    expect(createRun('chord', seeded(3), 'master').rounds).toHaveLength(8);
  });
});

describe('rhythm and speed rush', () => {
  test.each(['rhythm', 'gauntlet'])('%s: perfect taps give full score and a full combo', (code) => {
    const final = play(code, (s) => {
      if (s.phase === 'beat') {
        return arcadeReducer(s, { type: 'TAP', pad: s.rounds[s.round], elapsedMs: beatConfig(code, s.round).targetMs });
      }
      return advance(s);
    });
    expect(final.score).toBe(final.maxScore);
    expect(final.bestCombo).toBe(final.totalRounds);
    expect(final.misses).toBe(0);
  });

  test.each(['rhythm', 'gauntlet'])('%s: letting every beat time out ends with 0, not a crash', (code) => {
    const final = play(code, (s) => (s.phase === 'beat' ? arcadeReducer(s, { type: 'TIMEOUT', token: s.token }) : advance(s)));
    expect(final.score).toBe(0);
    expect(final.misses).toBe(final.totalRounds);
  });

  test('double tap on the second-to-last beat no longer skips past the end (old crash)', () => {
    let s = start('rhythm');
    while (s.round < s.totalRounds - 2) {
      s = arcadeReducer(s, { type: 'TAP', pad: s.rounds[s.round], elapsedMs: 900 });
      s = advance(s);
    }
    const pad = s.rounds[s.round];
    s = arcadeReducer(s, { type: 'TAP', pad, elapsedMs: 870 });
    const afterFirst = s;
    s = arcadeReducer(s, { type: 'TAP', pad, elapsedMs: 880 }); // second tap of the double tap
    expect(s).toBe(afterFirst);
    s = advance(s);
    expect(s.round).toBe(s.totalRounds - 1);
    expect(PADS[s.rounds[s.round]]).toBeDefined();
  });

  test('a stale timeout from the previous beat is ignored', () => {
    let s = start('gauntlet');
    const oldToken = s.token;
    s = arcadeReducer(s, { type: 'TAP', pad: s.rounds[0], elapsedMs: beatConfig('gauntlet', 0).targetMs });
    s = advance(s);
    const before = s;
    s = arcadeReducer(s, { type: 'TIMEOUT', token: oldToken });
    expect(s).toBe(before);
  });

  test('timing windows: perfect / good / early / late, and the wrong pad scores 0', () => {
    const { targetMs, perfectMs, goodMs } = beatConfig('rhythm', 0);
    expect(judgeBeat('rhythm', 0, targetMs).kind).toBe('perfect');
    expect(judgeBeat('rhythm', 0, targetMs + perfectMs + 1).kind).toBe('good');
    expect(judgeBeat('rhythm', 0, targetMs - goodMs - 1).kind).toBe('early');
    expect(judgeBeat('rhythm', 0, targetMs + goodMs + 1).kind).toBe('late');
    const s = arcadeReducer(start('rhythm'), { type: 'TAP', pad: wrongPad(start('rhythm').rounds[0]), elapsedMs: targetMs });
    expect(s.feedback.kind).toBe('wrong');
    expect(s.score).toBe(0);
  });

  test('speed rush gets faster each round but never below 640 ms', () => {
    const durations = Array.from({ length: 12 }, (_, round) => beatConfig('gauntlet', round).durationMs);
    expect(durations[11]).toBeLessThan(durations[0]);
    expect(Math.min(...durations)).toBeGreaterThanOrEqual(640);
  });
});

describe('music memory', () => {
  const showAll = (s) => {
    let next = s;
    while (next.phase === 'show') next = arcadeReducer(next, { type: 'SHOW_STEP', token: next.token });
    return next;
  };

  test('repeating every chain clears all 5 levels; chains grow 3 → 7', () => {
    const lengths = [];
    const final = play('memory', (s) => {
      if (s.phase === 'show') { lengths.push(s.sequence.length); return showAll(s); }
      if (s.phase === 'input') return arcadeReducer(s, { type: 'TAP', pad: s.sequence[s.inputIndex] });
      return advance(s);
    });
    expect(final.score).toBe(5);
    expect(lengths).toEqual([3, 4, 5, 6, 7]);
  });

  test('first mistake replays the same chain, second mistake ends the run', () => {
    let s = showAll(start('memory'));
    const chain = s.sequence;
    s = arcadeReducer(s, { type: 'TAP', pad: wrongPad(chain[0]) });
    expect(s.phase).toBe('retryFeedback');
    s = showAll(advance(s));
    expect(s.sequence).toEqual(chain);
    s = arcadeReducer(s, { type: 'TAP', pad: wrongPad(chain[0]) });
    expect(s.phase).toBe('done');
    expect(s.score).toBe(0);
  });

  test('taps while the chain is still playing are ignored', () => {
    const s = start('memory');
    expect(arcadeReducer(s, { type: 'TAP', pad: 0 })).toBe(s);
  });
});

describe('sound detective', () => {
  test('naming every instrument scores 8/8', () => {
    const final = play('soundcheck', (s) => {
      if (s.phase === 'listen') return arcadeReducer(s, { type: 'LISTEN_DONE', token: s.token });
      if (s.phase === 'answer') return arcadeReducer(s, { type: 'TAP', pad: s.rounds[s.round] });
      return advance(s);
    });
    expect(final.score).toBe(8);
  });

  test('three wrong answers end the run; one free replay per round', () => {
    let s = arcadeReducer(start('soundcheck'), { type: 'LISTEN_DONE', token: 1 });
    s = arcadeReducer(s, { type: 'REPLAY' });
    expect(s.phase).toBe('listen');
    s = arcadeReducer(s, { type: 'LISTEN_DONE', token: s.token });
    expect(arcadeReducer(s, { type: 'REPLAY' })).toBe(s);
    for (let i = 0; i < 3; i += 1) {
      s = arcadeReducer(s, { type: 'TAP', pad: wrongPad(s.rounds[s.round]) });
      if (s.phase === 'retryFeedback') s = arcadeReducer(advance(s), { type: 'LISTEN_DONE', token: s.token + 1 });
    }
    expect(s.phase).toBe('done');
    expect(s.strikes).toBe(3);
  });
});

describe('chord builder', () => {
  test('rounds are chords (arrays of distinct pads) of size 2,2,3,3,3', () => {
    const s = createRun('chord', seeded(11));
    expect(s.rounds.map((c) => c.length)).toEqual([2, 2, 3, 3, 3]);
    s.rounds.forEach((chord) => expect(new Set(chord).size).toBe(chord.length));
  });

  test('building every chord scores 5/5; repeated taps on a chosen pad are ignored', () => {
    const final = play('chord', (s) => {
      if (s.phase === 'show') return arcadeReducer(s, { type: 'SHOW_DONE', token: s.token });
      if (s.phase === 'build') {
        const pad = s.rounds[s.round].find((p) => !s.selection.includes(p));
        const next = arcadeReducer(s, { type: 'TAP', pad });
        if (next.phase === 'build') expect(arcadeReducer(next, { type: 'TAP', pad })).toBe(next);
        return next;
      }
      return advance(s);
    });
    expect(final.score).toBe(5);
  });

  test('a wrong pad clears the selection; the third one ends the run', () => {
    let s = arcadeReducer(start('chord'), { type: 'SHOW_DONE', token: 1 });
    const chord = s.rounds[0];
    const outsider = [0, 1, 2, 3].find((p) => !chord.includes(p));
    s = arcadeReducer(s, { type: 'TAP', pad: chord[0] });
    s = arcadeReducer(s, { type: 'TAP', pad: outsider });
    expect(s.selection).toEqual([]);
    expect(s.phase).toBe('build');
    s = arcadeReducer(arcadeReducer(s, { type: 'TAP', pad: outsider }), { type: 'TAP', pad: outsider });
    expect(s.phase).toBe('done');
  });
});

describe('mix engineer (moving fader)', () => {
  test('stopping on the gold mark scores 10/10, far away scores 0', () => {
    const perfect = play('mixer', (s) => (s.phase === 'sweep' ? arcadeReducer(s, { type: 'STOP', value: s.rounds[s.round] }) : advance(s)));
    expect(perfect.score).toBe(10);
    const bad = play('mixer', (s) => (s.phase === 'sweep' ? arcadeReducer(s, { type: 'STOP', value: s.rounds[s.round] > 0.5 ? 0 : 1 }) : advance(s)));
    expect(bad.score).toBe(0);
  });

  test('judgement bands and junk input', () => {
    expect(judgeMix(0, 0.5, 0.52).kind).toBe('perfect');
    expect(judgeMix(0, 0.5, 0.58).kind).toBe('good');
    expect(judgeMix(0, 0.5, 0.8).kind).toBe('miss');
    expect(judgeMix(0, undefined, 0.5).points).toBe(0);
  });

  test('targets stay inside the fader', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      createRun('mixer', seeded(seed)).rounds.forEach((t) => { expect(t).toBeGreaterThanOrEqual(0.15); expect(t).toBeLessThanOrEqual(0.85); });
    }
  });
});

describe('fuzz: random taps and timers never break any game', () => {
  test.each(GAME_CODES)('%s survives 200 random runs on every difficulty', (code) => {
    const random = seeded(99);
    const actions = ['TAP', 'TAP', 'TAP', 'TIMEOUT', 'ADVANCE', 'SHOW_STEP', 'SHOW_DONE', 'LISTEN_DONE', 'REPLAY', 'STOP', 'START'];
    for (let runIndex = 0; runIndex < 200; runIndex += 1) {
      let s = createRun(code, seeded(runIndex + 1), DIFFICULTY_IDS[runIndex % DIFFICULTY_IDS.length]);
      for (let step = 0; step < 400 && s.phase !== 'done'; step += 1) {
        const type = actions[Math.floor(random() * actions.length)];
        const useToken = random() < 0.85;
        s = arcadeReducer(s, {
          type, pad: Math.floor(random() * 4), elapsedMs: random() * 1500, value: random(),
          ...(useToken ? { token: s.token } : { token: s.token - 1 }),
        });
        expect(s.round).toBeLessThan(s.totalRounds);
        expect(s.score).toBeLessThanOrEqual(s.maxScore);
        if (s.code === 'memory') expect(s.inputIndex).toBeLessThanOrEqual(s.sequence.length);
      }
    }
  });
});

test('stars: 0–3 by accuracy', () => {
  expect([starsFor(0, 16), starsFor(6, 16), starsFor(11, 16), starsFor(15, 16)]).toEqual([0, 1, 2, 3]);
});
