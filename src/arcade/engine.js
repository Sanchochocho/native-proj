// Pure game logic for the six arcade games.
//
// Every game is a reducer: (state, action) => state. React keeps the state in
// useReducer, so each action always sees the latest state. Two fast taps or a
// timer that fires late can no longer push a game past its last round (the
// cause of "Cannot read property 'sound' of undefined").
//
// Timer-driven actions carry the `token` they were scheduled with. The token
// changes on every phase change, so a stale timer is simply ignored.

export const PAD_COUNT = 4;

export const PADS = [
  { id: 0, name: 'ГИТАРА', symbol: 'guitar', sound: 'guitar', color: '#F6CFCB', deep: '#C9736B', glow: '#FFE1DC' },
  { id: 1, name: 'БАС', symbol: 'bass', sound: 'bass', color: '#CFE0F2', deep: '#6B8DB8', glow: '#E3F0FF' },
  { id: 2, name: 'БАРАБАНЫ', symbol: 'drum', sound: 'drums', color: '#F5E2BC', deep: '#C2934A', glow: '#FFF1D2' },
  { id: 3, name: 'КЛАВИШИ', symbol: 'keys', sound: 'keys', color: '#E2D7F0', deep: '#8D74B5', glow: '#F1E9FF' },
];

export const DIFFICULTY_IDS = ['easy', 'normal', 'hard', 'master'];
export const DEFAULT_DIFFICULTY = 'easy';

// Per-game tuning for each difficulty. Harder levels are longer, faster and
// stricter, and take away the visual hints (lit pads, shown chord cards) so the
// player has to rely on their ear and memory.
export const TUNING = {
  rhythm: {
    easy: { rounds: 8, beatMs: 1400, perfectMs: 130, goodMs: 300, hint: true },
    normal: { rounds: 10, beatMs: 1150, perfectMs: 105, goodMs: 240, hint: true },
    hard: { rounds: 12, beatMs: 950, perfectMs: 85, goodMs: 190, hint: false },
    master: { rounds: 14, beatMs: 800, perfectMs: 65, goodMs: 150, hint: false },
  },
  gauntlet: {
    easy: { rounds: 12, beatMs: 1100, stepMs: 38, minMs: 640, perfectMs: 95, goodMs: 230, hint: false },
    normal: { rounds: 16, beatMs: 1000, stepMs: 34, minMs: 560, perfectMs: 80, goodMs: 190, hint: false },
    hard: { rounds: 20, beatMs: 900, stepMs: 30, minMs: 480, perfectMs: 65, goodMs: 150, hint: false },
    master: { rounds: 24, beatMs: 800, stepMs: 28, minMs: 420, perfectMs: 55, goodMs: 120, hint: false },
  },
  soundcheck: {
    // clip: how many instruments play in a row; the player names one of them.
    easy: { rounds: 8, strikes: 3, replays: 1, clip: 1, gapMs: 0 },
    normal: { rounds: 10, strikes: 3, replays: 1, clip: 2, gapMs: 560 },
    hard: { rounds: 10, strikes: 2, replays: 1, clip: 3, gapMs: 460 },
    master: { rounds: 12, strikes: 1, replays: 0, clip: 4, gapMs: 380 },
  },
  chord: {
    // blind: the chord is only heard, the cards stay hidden.
    easy: { sizes: [2, 2, 3, 3, 3], strikes: 3, showMs: 2000, strumMs: 120, blind: false, hint: true },
    normal: { sizes: [2, 3, 2, 3, 3, 3], strikes: 3, showMs: 1500, strumMs: 90, blind: false, hint: false },
    hard: { sizes: [2, 3, 2, 3, 3, 3, 3], strikes: 2, showMs: 1700, strumMs: 110, blind: true, hint: false },
    master: { sizes: [3, 2, 3, 3, 2, 3, 3, 3], strikes: 1, showMs: 1300, strumMs: 35, blind: true, hint: false },
  },
  mixer: {
    easy: { rounds: 5, periodMs: 2600, speedup: 0.87, minMs: 1300, perfect: 0.045, good: 0.11 },
    normal: { rounds: 6, periodMs: 2200, speedup: 0.88, minMs: 1100, perfect: 0.035, good: 0.085 },
    hard: { rounds: 7, periodMs: 1800, speedup: 0.9, minMs: 950, perfect: 0.028, good: 0.065 },
    master: { rounds: 8, periodMs: 1450, speedup: 0.92, minMs: 800, perfect: 0.022, good: 0.05 },
  },
  memory: {
    // fresh: a brand-new chain every level instead of adding one note.
    // blind: the chain is only played, the pads do not light up.
    easy: { levels: 5, start: 3, strikes: 2, litMs: 460, gapMs: 190, fresh: false, blind: false },
    normal: { levels: 6, start: 4, strikes: 2, litMs: 380, gapMs: 150, fresh: false, blind: false },
    hard: { levels: 6, start: 4, strikes: 2, litMs: 320, gapMs: 120, fresh: true, blind: false },
    master: { levels: 6, start: 4, strikes: 1, litMs: 360, gapMs: 140, fresh: true, blind: true },
  },
};

export const GAME_CODES = Object.keys(TUNING);

export function normalizeDifficulty(difficulty) {
  return DIFFICULTY_IDS.includes(difficulty) ? difficulty : DEFAULT_DIFFICULTY;
}

export function rulesFor(code, difficulty = DEFAULT_DIFFICULTY) {
  const tuning = TUNING[code]?.[normalizeDifficulty(difficulty)];
  if (!tuning) throw new Error(`Unknown arcade game: ${code}`);
  switch (code) {
    case 'rhythm':
    case 'gauntlet':
    case 'mixer': return { ...tuning, maxScore: tuning.rounds * 2, maxStrikes: 0 };
    case 'soundcheck': return { ...tuning, maxScore: tuning.rounds, maxStrikes: tuning.strikes };
    case 'chord': return { ...tuning, rounds: tuning.sizes.length, maxScore: tuning.sizes.length, maxStrikes: tuning.strikes };
    default: return { ...tuning, rounds: tuning.levels, maxScore: tuning.levels, maxStrikes: tuning.strikes };
  }
}

// Easy rules, kept for callers that do not care about difficulty.
export const GAME_RULES = Object.fromEntries(GAME_CODES.map((code) => [code, rulesFor(code)]));

// Pauses (ms) the screen waits in a feedback phase before ADVANCE.
export const FEEDBACK_MS = { beat: 420, gauntletBeat: 300, round: 850, retry: 1000, levelUp: 1100, done: 900 };

// ---- timing helpers -------------------------------------------------------

export function beatConfig(code, round, difficulty = DEFAULT_DIFFICULTY) {
  const tuning = rulesFor(code === 'gauntlet' ? 'gauntlet' : 'rhythm', difficulty);
  const durationMs = code === 'gauntlet' ? Math.max(tuning.minMs, tuning.beatMs - round * tuning.stepMs) : tuning.beatMs;
  return {
    durationMs,
    // The note reaches the hit line at 62% of the beat.
    targetMs: Math.round(durationMs * 0.62),
    perfectMs: tuning.perfectMs,
    goodMs: tuning.goodMs,
  };
}

export function judgeBeat(code, round, elapsedMs, difficulty = DEFAULT_DIFFICULTY) {
  const { targetMs, perfectMs, goodMs } = beatConfig(code, round, difficulty);
  const delta = elapsedMs - targetMs;
  const distance = Math.abs(delta);
  if (distance <= perfectMs) return { kind: 'perfect', points: 2 };
  if (distance <= goodMs) return { kind: 'good', points: 1 };
  return { kind: delta < 0 ? 'early' : 'late', points: 0 };
}

export function mixerConfig(round, difficulty = DEFAULT_DIFFICULTY) {
  // Full sweep (bottom → top → bottom) gets faster every round.
  const tuning = rulesFor('mixer', difficulty);
  const periodMs = Math.max(tuning.minMs, Math.round(tuning.periodMs * tuning.speedup ** round));
  return { periodMs, perfect: tuning.perfect, good: tuning.good, basePeriodMs: TUNING.mixer.easy.periodMs };
}

export function judgeMix(round, value, target, difficulty = DEFAULT_DIFFICULTY) {
  const { perfect, good } = mixerConfig(round, difficulty);
  const distance = Math.abs(Number(value) - Number(target));
  if (!Number.isFinite(distance)) return { kind: 'miss', points: 0, distance: 1 };
  if (distance <= perfect) return { kind: 'perfect', points: 2, distance };
  if (distance <= good) return { kind: 'good', points: 1, distance };
  return { kind: 'miss', points: 0, distance };
}

// ---- run creation ---------------------------------------------------------

const randomPad = (random) => Math.min(PAD_COUNT - 1, Math.floor(random() * PAD_COUNT));

function randomPads(length, random) {
  const pads = [];
  while (pads.length < length) {
    const pad = randomPad(random);
    // Never three of the same pad in a row: it reads as a glitch.
    if (pads.length >= 2 && pads[pads.length - 1] === pad && pads[pads.length - 2] === pad) continue;
    pads.push(pad);
  }
  return pads;
}

function randomChord(size, random) {
  const chord = [];
  while (chord.length < size) {
    const pad = randomPad(random);
    if (!chord.includes(pad)) chord.push(pad);
  }
  return chord.sort((a, b) => a - b);
}

// A listening clip of distinct instruments with the answer at position `ask`.
function randomClip(target, length, random) {
  const others = [0, 1, 2, 3].filter((pad) => pad !== target);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const ask = Math.min(length - 1, Math.floor(random() * length));
  const clip = others.slice(0, length - 1);
  clip.splice(ask, 0, target);
  return { clip, ask };
}

function roundsFor(code, rules, random) {
  if (code === 'rhythm' || code === 'gauntlet' || code === 'soundcheck') return randomPads(rules.rounds, random);
  if (code === 'chord') return rules.sizes.map((size) => randomChord(size, random));
  if (code === 'mixer') return Array.from({ length: rules.rounds }, () => Math.round((0.15 + random() * 0.7) * 100) / 100);
  return [];
}

export function createRun(code, random = Math.random, difficulty = DEFAULT_DIFFICULTY) {
  if (!TUNING[code]) throw new Error(`Unknown arcade game: ${code}`);
  const level = normalizeDifficulty(difficulty);
  const rules = rulesFor(code, level);
  const rounds = roundsFor(code, rules, random);
  return {
    code,
    difficulty: level,
    rules,
    phase: 'countdown',
    token: 0,
    round: 0,
    totalRounds: rules.rounds,
    maxScore: rules.maxScore,
    maxStrikes: rules.maxStrikes,
    rounds,
    score: 0,
    misses: 0,
    strikes: 0,
    combo: 0,
    bestCombo: 0,
    feedback: null,
    feedbackId: 0,
    flash: null, // { pad, kind, id } — pad highlight caused by the player
    // memory
    sequence: code === 'memory' ? randomPads(rules.start, random) : [],
    showIndex: 0,
    inputIndex: 0,
    // chord
    selection: [],
    // soundcheck: the clip played each round; rounds[round] is the answer
    clips: code === 'soundcheck' ? rounds.map((target) => randomClip(target, rules.clip, random)) : [],
    replaysLeft: code === 'soundcheck' ? rules.replays : 0,
    // mixer
    lastMix: null,
    random,
  };
}

// ---- helpers --------------------------------------------------------------

function go(state, phase, patch = {}) {
  return { ...state, ...patch, phase, token: state.token + 1 };
}

function withFeedback(state, kind, text, extra = {}) {
  return { ...state, feedback: { kind, text, ...extra }, feedbackId: state.feedbackId + 1 };
}

function hit(state, points) {
  const combo = points > 0 ? state.combo + 1 : 0;
  return {
    ...state,
    score: Math.min(state.maxScore, state.score + points),
    misses: points > 0 ? state.misses : state.misses + 1,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
  };
}

function flash(state, pad, kind) {
  return { ...state, flash: { pad, kind, id: (state.flash?.id || 0) + 1 } };
}

function finish(state) {
  return go(state, 'done', { finished: true });
}

export function currentTarget(state) {
  if (state.code === 'memory') return state.sequence[state.showIndex];
  return state.rounds[state.round];
}

const BEAT_TEXT = {
  perfect: 'ИДЕАЛЬНО!', good: 'В ТАКТ!', early: 'РАНО', late: 'ПОЗДНО', miss: 'МИМО', wrong: 'НЕ ТОТ ИНСТРУМЕНТ',
};

// ---- reducer --------------------------------------------------------------

export function arcadeReducer(state, action) {
  if (!state || !action) return state;
  if (action.type === 'RESET') return action.state;
  // Timer actions must match the phase they were scheduled for.
  if (action.token !== undefined && action.token !== state.token) return state;
  if (state.phase === 'done') return state;

  if (action.type === 'START') {
    if (state.phase !== 'countdown') return state;
    if (state.code === 'rhythm' || state.code === 'gauntlet') return go(state, 'beat');
    if (state.code === 'memory') return go(state, 'show', { showIndex: 0, inputIndex: 0 });
    if (state.code === 'soundcheck') return go(state, 'listen');
    if (state.code === 'chord') return go(state, 'show', { selection: [] });
    return go(state, 'sweep');
  }

  switch (state.code) {
    case 'rhythm':
    case 'gauntlet': return rhythmReducer(state, action);
    case 'memory': return memoryReducer(state, action);
    case 'soundcheck': return soundcheckReducer(state, action);
    case 'chord': return chordReducer(state, action);
    case 'mixer': return mixerReducer(state, action);
    default: return state;
  }
}

function rhythmReducer(state, action) {
  if (action.type === 'TAP' && state.phase === 'beat') {
    const target = state.rounds[state.round];
    const judgement = action.pad !== target
      ? { kind: 'wrong', points: 0 }
      : judgeBeat(state.code, state.round, Number(action.elapsedMs) || 0, state.difficulty);
    let next = hit(state, judgement.points);
    next = flash(next, action.pad, judgement.points > 0 ? 'correct' : 'wrong');
    next = withFeedback(next, judgement.kind, BEAT_TEXT[judgement.kind], { points: judgement.points, combo: next.combo });
    return go(next, 'beatFeedback');
  }
  if (action.type === 'TIMEOUT' && state.phase === 'beat') {
    const next = withFeedback(hit(state, 0), 'miss', BEAT_TEXT.miss, { points: 0, combo: 0 });
    return go(next, 'beatFeedback');
  }
  if (action.type === 'ADVANCE' && state.phase === 'beatFeedback') {
    if (state.round + 1 >= state.totalRounds) return finish(state);
    return go(state, 'beat', { round: state.round + 1, flash: null });
  }
  return state;
}

function memoryReducer(state, action) {
  if (action.type === 'SHOW_STEP' && state.phase === 'show') {
    const showIndex = state.showIndex + 1;
    if (showIndex >= state.sequence.length) return go(state, 'input', { showIndex, inputIndex: 0 });
    return go(state, 'show', { showIndex });
  }
  if (action.type === 'TAP' && state.phase === 'input') {
    const expected = state.sequence[state.inputIndex];
    if (action.pad !== expected) {
      const strikes = state.strikes + 1;
      let next = flash({ ...state, strikes, misses: state.misses + 1, combo: 0 }, action.pad, 'wrong');
      if (strikes >= state.maxStrikes) {
        next = withFeedback(next, 'fail', 'ЦЕПОЧКА ПРЕРВАНА');
        return finish(next);
      }
      next = withFeedback(next, 'wrong', 'ОШИБКА! ПОСЛУШАЙ ЕЩЁ РАЗ');
      return go(next, 'retryFeedback');
    }
    const inputIndex = state.inputIndex + 1;
    let next = flash({ ...state, inputIndex }, action.pad, 'correct');
    if (inputIndex < state.sequence.length) return next;
    next = hit(next, 1);
    if (next.score >= state.maxScore) {
      next = withFeedback(next, 'levelup', `ВСЕ ${state.maxScore} УРОВНЕЙ!`);
      return finish(next);
    }
    next = withFeedback(next, 'levelup', `УРОВЕНЬ ${next.score + 1}!`);
    return go(next, 'levelFeedback');
  }
  if (action.type === 'ADVANCE' && state.phase === 'retryFeedback') {
    return go(state, 'show', { showIndex: 0, inputIndex: 0, flash: null });
  }
  if (action.type === 'ADVANCE' && state.phase === 'levelFeedback') {
    const length = state.sequence.length + 1;
    const sequence = state.rules?.fresh ? randomPads(length, state.random) : [...state.sequence, ...randomPads(1, state.random)];
    return go(state, 'show', { sequence, showIndex: 0, inputIndex: 0, round: state.round + 1, flash: null });
  }
  return state;
}

function soundcheckReducer(state, action) {
  if (action.type === 'LISTEN_DONE' && state.phase === 'listen') return go(state, 'answer');
  if (action.type === 'REPLAY' && state.phase === 'answer' && state.replaysLeft > 0) {
    return go(state, 'listen', { replaysLeft: state.replaysLeft - 1 });
  }
  if (action.type === 'TAP' && state.phase === 'answer') {
    const target = state.rounds[state.round];
    if (action.pad !== target) {
      const strikes = state.strikes + 1;
      let next = flash({ ...state, strikes, misses: state.misses + 1, combo: 0 }, action.pad, 'wrong');
      if (strikes >= state.maxStrikes) return finish(withFeedback(next, 'fail', 'ПОПЫТКИ ЗАКОНЧИЛИСЬ'));
      next = withFeedback(next, 'wrong', 'НЕ ТОТ ТЕМБР');
      return go(next, 'retryFeedback');
    }
    let next = flash(hit(state, 1), action.pad, 'correct');
    next = withFeedback(next, 'correct', 'ВЕРНО!', { combo: next.combo });
    return go(next, 'roundFeedback');
  }
  if (action.type === 'ADVANCE' && state.phase === 'retryFeedback') return go(state, 'listen', { flash: null });
  if (action.type === 'ADVANCE' && state.phase === 'roundFeedback') {
    if (state.round + 1 >= state.totalRounds) return finish(state);
    return go(state, 'listen', { round: state.round + 1, replaysLeft: state.rules?.replays ?? 1, flash: null });
  }
  return state;
}

function chordReducer(state, action) {
  if (action.type === 'SHOW_DONE' && state.phase === 'show') return go(state, 'build', { selection: [] });
  if (action.type === 'TAP' && state.phase === 'build') {
    const chord = state.rounds[state.round];
    if (state.selection.includes(action.pad)) return state;
    if (!chord.includes(action.pad)) {
      const strikes = state.strikes + 1;
      let next = flash({ ...state, strikes, misses: state.misses + 1, combo: 0, selection: [] }, action.pad, 'wrong');
      if (strikes >= state.maxStrikes) return finish(withFeedback(next, 'fail', 'АККОРД РАССЫПАЛСЯ'));
      return withFeedback(next, 'wrong', `НЕ ТОТ ИНСТРУМЕНТ · ${strikes}/${state.maxStrikes}`);
    }
    const selection = [...state.selection, action.pad];
    let next = flash({ ...state, selection }, action.pad, 'correct');
    if (selection.length < chord.length) return next;
    next = hit(next, 1);
    next = withFeedback(next, 'correct', 'АККОРД СОБРАН!', { combo: next.combo });
    return go(next, 'roundFeedback');
  }
  if (action.type === 'ADVANCE' && state.phase === 'roundFeedback') {
    if (state.round + 1 >= state.totalRounds) return finish(state);
    return go(state, 'show', { round: state.round + 1, selection: [], flash: null });
  }
  return state;
}

function mixerReducer(state, action) {
  if (action.type === 'STOP' && state.phase === 'sweep') {
    const target = state.rounds[state.round];
    const judgement = judgeMix(state.round, action.value, target, state.difficulty);
    let next = hit(state, judgement.points);
    const text = judgement.kind === 'perfect' ? 'ЧИСТЫЙ МИКС!' : judgement.kind === 'good' ? 'ПОЧТИ В ЦЕЛЬ' : 'ПЕРЕГРУЗ';
    next = withFeedback(next, judgement.kind, text, { points: judgement.points, combo: next.combo });
    return go(next, 'roundFeedback', { lastMix: { value: Number(action.value), target, kind: judgement.kind } });
  }
  if (action.type === 'ADVANCE' && state.phase === 'roundFeedback') {
    if (state.round + 1 >= state.totalRounds) return finish(state);
    return go(state, 'sweep', { round: state.round + 1, lastMix: null });
  }
  return state;
}

// ---- result helpers -------------------------------------------------------

export function starsFor(score, maxScore) {
  const ratio = score / Math.max(1, maxScore);
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.65) return 2;
  if (ratio >= 0.35) return 1;
  return 0;
}

export function feedbackDelay(state) {
  if (state.phase === 'beatFeedback') return state.code === 'gauntlet' ? FEEDBACK_MS.gauntletBeat : FEEDBACK_MS.beat;
  if (state.phase === 'retryFeedback') return FEEDBACK_MS.retry;
  if (state.phase === 'levelFeedback') return FEEDBACK_MS.levelUp;
  if (state.phase === 'roundFeedback') return FEEDBACK_MS.round;
  return null;
}
