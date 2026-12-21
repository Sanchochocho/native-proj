// One arcade run: drives the engine with timers, sounds and the game stage.
import React, { useEffect, useReducer, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon, { IconText } from '../components/Icon';
import { showDialog } from '../components/GameDialog';
import { GameButton } from '../components/ui';
import { arcadeReducer, beatConfig, createRun, FEEDBACK_MS, feedbackDelay, mixerConfig, PADS, rulesFor } from './engine';
import { ARCADE_DIFFICULTIES, ARCADE_GAMES } from '../utils/constants';
import {
  AnimatedProgress, BeatTrack, ComboBadge, Countdown, FaderSweep, FloatingNotes, JudgementPopup,
  ListeningWave, Lives, PadGrid, RoundDots, STAGE,
} from './ArcadeFx';

export const GAME_INFO = {
  rhythm: { title: ARCADE_GAMES.rhythm.title, label: 'RHYTHM PRACTICE', icon: 'drum', tile: '#F6CFD6', blurb: (r) => `${r.rounds} тактов. Жми инструмент, когда нота входит в золотой круг.${r.hint ? '' : ' Без подсветки.'}` },
  soundcheck: { title: ARCADE_GAMES.soundcheck.title, label: 'SOUND DETECTIVE', icon: 'headphones', tile: '#D7E0F4', blurb: (r) => (r.clip > 1 ? `${r.rounds} раундов: звучат ${r.clip} инструмента подряд — назови нужный по счёту.` : `${r.rounds} раундов на слух: узнай инструмент по звуку.`) + ` ${livesText(r.strikes)}.` },
  chord: { title: ARCADE_GAMES.chord.title, label: 'CHORD BUILDER', icon: 'score', tile: '#D9EAD7', blurb: (r) => `${r.sizes.length} аккордов: ${r.blind ? 'услышь состав только на слух' : 'запомни состав'} и собери его. ${livesText(r.strikes)}.` },
  mixer: { title: ARCADE_GAMES.mixer.title, label: 'MIX ENGINEER', icon: 'faders', tile: '#D3E8E3', blurb: (r) => `${r.rounds} раундов: фейдер бегает вверх-вниз — останови его в золотой зоне.` },
  memory: { title: ARCADE_GAMES.memory.title, label: 'MUSIC MEMORY', icon: 'brain', tile: '#E2DDF2', blurb: (r) => `${r.levels} уровней: цепочка от ${r.start} до ${r.start + r.levels - 1} нот${r.fresh ? ', каждый раз новая' : ''}${r.blind ? ', только на слух' : ''}. ${livesText(r.strikes)}.` },
  gauntlet: { title: ARCADE_GAMES.gauntlet.title, label: 'SPEED RUSH', icon: 'bolt', tile: '#F6E0C2', blurb: (r) => `${r.rounds} тактов, темп ускоряется. Держи точность до финала.` },
};

function livesText(count) {
  if (count === 1) return '1 жизнь';
  return `${count} ${count < 5 ? 'жизни' : 'жизней'}`;
}

export function gameBlurb(code, difficulty) {
  return GAME_INFO[code].blurb(rulesFor(code, difficulty));
}

const ORDINALS = ['ПЕРВЫМ', 'ВТОРЫМ', 'ТРЕТЬИМ', 'ЧЕТВЁРТЫМ'];

const ACTIVE_PHASES = ['beat', 'input', 'answer', 'build'];

export default function ArcadeRun({ code, difficulty = 'easy', sound, reduceMotion = false, onFinish, onExit }) {
  const [state, dispatch] = useReducer(arcadeReducer, code, (gameCode) => createRun(gameCode, Math.random, difficulty));
  const [showLit, setShowLit] = useState(false);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const stateRef = useRef(state);
  stateRef.current = state;
  const beatStartRef = useRef(0);
  const { phase, token } = state;

  // Every phase change gets a new token: schedule that phase's timers.
  useEffect(() => {
    const current = stateRef.current;
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const play = (name) => soundRef.current?.(name);
    setShowLit(false);

    if (current.phase === 'beat') {
      beatStartRef.current = Date.now();
      play('tick');
      later(beatConfig(current.code, current.round, current.difficulty).durationMs, () => dispatch({ type: 'TIMEOUT', token: current.token }));
    } else if (current.phase === 'show' && current.code === 'memory') {
      const pad = current.sequence[current.showIndex];
      const { litMs, gapMs } = current.rules;
      const lead = current.showIndex === 0 ? 450 : 80;
      later(lead, () => { setShowLit(true); play(PADS[pad]?.sound || 'click'); });
      later(lead + litMs, () => setShowLit(false));
      later(lead + litMs + gapMs, () => dispatch({ type: 'SHOW_STEP', token: current.token }));
    } else if (current.phase === 'show' && current.code === 'chord') {
      const { showMs, strumMs } = current.rules;
      (current.rounds[current.round] || []).forEach((pad, index) => later(260 + index * strumMs, () => play(PADS[pad]?.sound || 'click')));
      later(showMs, () => dispatch({ type: 'SHOW_DONE', token: current.token }));
    } else if (current.phase === 'listen') {
      const { clip } = current.clips[current.round] || { clip: [current.rounds[current.round]] };
      const gap = current.rules.gapMs || 0;
      clip.forEach((pad, index) => later(420 + index * gap, () => play(PADS[pad]?.sound || 'click')));
      later(420 + (clip.length - 1) * gap + 980, () => dispatch({ type: 'LISTEN_DONE', token: current.token }));
    } else if (current.phase === 'done') {
      later(FEEDBACK_MS.done, () => finishRef.current?.(current));
    } else {
      const delay = feedbackDelay(current);
      if (delay != null) later(delay, () => dispatch({ type: 'ADVANCE', token: current.token }));
    }
    return () => timers.forEach(clearTimeout);
  }, [token]);

  // Feedback sounds.
  useEffect(() => {
    const feedback = stateRef.current.feedback;
    if (!stateRef.current.feedbackId || !feedback) return;
    const play = soundRef.current;
    const comboMilestone = feedback.combo >= 4 && feedback.combo % 4 === 0;
    if (feedback.kind === 'perfect') play(comboMilestone ? 'combo' : 'perfect');
    else if (feedback.kind === 'good') play(comboMilestone ? 'combo' : 'good');
    else if (feedback.kind === 'correct') play(feedback.combo >= 3 ? 'combo' : 'success');
    else if (feedback.kind === 'levelup') play('levelup');
    else if (feedback.kind === 'fail') play('lose');
    else play('miss');
  }, [state.feedbackId]);

  const padsEnabled = ACTIVE_PHASES.includes(phase);
  const tap = (pad) => {
    if (!ACTIVE_PHASES.includes(stateRef.current.phase)) return;
    soundRef.current?.(PADS[pad].sound);
    dispatch({ type: 'TAP', pad, elapsedMs: Date.now() - beatStartRef.current });
  };

  const askExit = () => {
    if (phase === 'done') return;
    showDialog({
      tone: 'danger', icon: 'door', title: 'Выйти из игры?', message: 'Эта попытка не сохранится, и награда за неё не потратится.',
      buttons: [
        { text: 'Играть дальше', style: 'cancel' },
        { text: 'Выйти', style: 'destructive', onPress: () => onExit?.() },
      ],
    });
  };

  const info = GAME_INFO[state.code];
  const level = ARCADE_DIFFICULTIES[state.difficulty] || ARCADE_DIFFICULTIES.easy;
  const mixer = mixerConfig(state.round, state.difficulty);
  const roundNumber = Math.min(state.round + 1, state.totalRounds);
  const progressValue = phase === 'done' ? 100 : (state.code === 'memory' ? state.score : state.round) / state.totalRounds * 100;

  let litPads = [];
  if (state.code === 'memory' && phase === 'show' && showLit && !state.rules.blind) litPads = [state.sequence[state.showIndex]];
  if (state.code === 'chord' && phase === 'show' && state.rules.hint) litPads = state.rounds[state.round] || [];
  if (state.code === 'rhythm' && phase === 'beat' && state.rules.hint) litPads = [state.rounds[state.round]];

  return (
    <View style={{ gap: 12 }}>
      <View testID="arcade-stage" style={{ borderRadius: 20, backgroundColor: STAGE.bg, borderWidth: 3, borderBottomWidth: 8, borderColor: '#1E1626', padding: 13, overflow: 'hidden', gap: 10 }}>
        <FloatingNotes reduceMotion={reduceMotion} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Pressable testID="arcade-exit-chip" accessibilityRole="button" accessibilityLabel="Выйти из игры" onPress={askExit} hitSlop={8} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: pressed ? '#EAD9C2' : STAGE.cream, borderWidth: 2, borderColor: STAGE.gold })}>
            <Icon name="close" size={15} />
            <Text style={{ color: '#4A3552', fontSize: 11, fontWeight: '900' }}>Выйти</Text>
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: STAGE.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2 }}>{info.label}</Text>
            <IconText icon={info.icon} size={19} numberOfLines={1} adjustsFontSizeToFit style={{ color: STAGE.cream, fontSize: 15, fontWeight: '900' }}>{info.title}</IconText>
            <View testID="arcade-difficulty" style={{ marginTop: 3, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: level.id === 'master' ? '#F2C46D' : level.bg }}>
              <Icon name={level.icon} size={14} />
              <Text style={{ color: level.id === 'master' ? '#3A2C42' : level.text, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 }}>{level.label.toUpperCase()} · НАГРАДА ×{level.reward}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end', minWidth: 62 }}>
            <Text style={{ color: STAGE.soft, fontSize: 10, fontWeight: '900' }}>{state.code === 'memory' ? 'УРОВЕНЬ' : 'РАУНД'}</Text>
            <Text testID="arcade-round" style={{ color: STAGE.cream, fontSize: 17, fontWeight: '900' }}>{roundNumber}/{state.totalRounds}</Text>
          </View>
        </View>

        <AnimatedProgress value={progressValue} />
        <RoundDots total={state.totalRounds} current={state.code === 'memory' ? state.score : state.round} done={phase === 'done'} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
            <Text style={{ color: STAGE.soft, fontSize: 11, fontWeight: '900' }}>ОЧКИ</Text>
            <Text testID="arcade-score" style={{ color: STAGE.gold, fontSize: 22, fontWeight: '900' }}>{state.score}</Text>
            <Text style={{ color: STAGE.soft, fontSize: 12, fontWeight: '900' }}>/ {state.maxScore}</Text>
          </View>
          <ComboBadge combo={state.combo} reduceMotion={reduceMotion} />
          {state.maxStrikes ? <Lives max={state.maxStrikes} used={state.strikes} /> : <View style={{ minWidth: 40 }} />}
        </View>

        <View style={{ minHeight: 170, justifyContent: 'center' }}>
          {phase === 'countdown'
            ? <Countdown sound={sound} reduceMotion={reduceMotion} onDone={() => dispatch({ type: 'START', token })} />
            : <GameDisplay state={state} reduceMotion={reduceMotion} showLit={showLit} onReplay={() => dispatch({ type: 'REPLAY' })} />}
          <JudgementPopup feedback={state.feedback} feedbackId={state.feedbackId} reduceMotion={reduceMotion} />
        </View>
      </View>

      {state.code === 'mixer' ? (
        <View style={{ borderRadius: 18, backgroundColor: STAGE.panel, borderWidth: 3, borderColor: '#1E1626', padding: 12 }}>
          <FaderSweep
            sweepKey={token}
            running={phase === 'sweep'}
            periodMs={mixer.periodMs}
            target={state.rounds[state.round]}
            perfect={mixer.perfect}
            good={mixer.good}
            lastMix={state.lastMix}
            disabled={phase !== 'sweep'}
            onStop={(value) => { soundRef.current?.('click'); dispatch({ type: 'STOP', value }); }}
          />
        </View>
      ) : (
        <PadGrid onPress={tap} disabled={!padsEnabled} litPad={null} flash={state.flash} selection={state.code === 'chord' ? state.selection : []} reduceMotion={reduceMotion} height={state.code === 'gauntlet' || state.code === 'rhythm' ? 104 : 112} litPads={litPads} />
      )}

      <GameButton testID="arcade-exit" title="Выйти в меню аркады" icon="back" variant="quiet" sound={null} onPress={askExit} />
    </View>
  );
}

function GameDisplay({ state, reduceMotion, showLit, onReplay }) {
  const { code, phase } = state;

  if (code === 'rhythm' || code === 'gauntlet') {
    const config = beatConfig(code, state.round, state.difficulty);
    const pad = state.rounds[state.round];
    const tempo = (1100 / config.durationMs).toFixed(1);
    return (
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          {phase === 'done' ? null : <Icon name={PADS[pad]?.symbol} size={20} />}
          <Text style={{ color: STAGE.cream, fontSize: 13, fontWeight: '900', textAlign: 'center' }}>
            {phase === 'done' ? 'Финальный аккорд!' : <>Жми <Text testID="beat-target" style={{ color: STAGE.gold }}>{PADS[pad]?.name}</Text> в золотом круге</>}
          </Text>
        </View>
        <BeatTrack beatKey={state.token} running={phase === 'beat'} durationMs={config.durationMs} targetMs={config.targetMs} perfectMs={config.perfectMs} goodMs={config.goodMs} pad={phase === 'done' ? null : pad} />
        <Text style={{ color: STAGE.soft, fontSize: 11, textAlign: 'center' }}>
          {code === 'gauntlet' ? `ТЕМП ×${tempo} · золото = +2, зелёная зона = +1` : 'Золотая середина = +2 очка, зелёная зона = +1'}
        </Text>
      </View>
    );
  }

  if (code === 'memory') {
    const showing = phase === 'show';
    const blind = state.rules.blind;
    const pad = state.sequence[state.showIndex];
    const filled = showing ? state.showIndex + (showLit ? 1 : 0) : state.inputIndex;
    return (
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: showing && showLit ? (blind ? '#5B4468' : PADS[pad]?.glow) : '#251B2D', borderWidth: 3, borderColor: showing && showLit ? STAGE.gold : STAGE.line }}>
          {showing && showLit && blind
            ? <ListeningWave active reduceMotion={reduceMotion} />
            : <Icon name={showing && showLit ? PADS[pad]?.symbol : phase === 'input' ? 'target' : blind ? 'headphones' : 'notes'} size={58} />}
        </View>
        <Text style={{ color: STAGE.gold, fontSize: 13, fontWeight: '900', letterSpacing: 1 }}>
          {showing ? (blind ? 'ТОЛЬКО НА СЛУХ — ЗАПОМИНАЙ' : 'СЛУШАЙ И ЗАПОМИНАЙ') : phase === 'input' ? 'ТВОЙ ХОД — ПОВТОРИ ЦЕПОЧКУ' : phase === 'levelFeedback' ? (state.rules.fresh ? 'ДАЛЬШЕ — НОВАЯ ЦЕПОЧКА' : 'ЦЕПОЧКА СТАНЕТ ДЛИННЕЕ') : phase === 'retryFeedback' ? 'ПОСЛУШАЙ ЕЩЁ РАЗ' : ' '}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {state.sequence.map((_, index) => (
            <View key={index} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: STAGE.gold, backgroundColor: index < filled ? STAGE.gold : 'transparent' }} />
          ))}
        </View>
      </View>
    );
  }

  if (code === 'soundcheck') {
    const listening = phase === 'listen';
    const { clip, ask } = state.clips[state.round] || { clip: [state.rounds[state.round]], ask: 0 };
    const multi = clip.length > 1;
    const question = multi ? `КАКОЙ ИНСТРУМЕНТ ЗВУЧАЛ ${ORDINALS[ask] || ''}?` : 'КАКОЙ ИНСТРУМЕНТ ЗВУЧАЛ?';
    return (
      <View style={{ alignItems: 'center', gap: 8 }}>
        {listening ? <ListeningWave active reduceMotion={reduceMotion} /> : <Icon name={phase === 'answer' ? 'question' : 'headphones'} size={60} />}
        {multi ? (
          <View testID="soundcheck-slots" style={{ flexDirection: 'row', gap: 6 }}>
            {clip.map((_, index) => {
              const asked = phase !== 'listen' && index === ask;
              return (
                <View key={index} style={{ width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: asked ? STAGE.gold : '#251B2D', borderWidth: 2, borderColor: asked ? STAGE.gold : STAGE.line }}>
                  <Text style={{ color: asked ? '#3A2C42' : STAGE.soft, fontSize: 12, fontWeight: '900' }}>{asked ? '?' : index + 1}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
        <Text testID="soundcheck-question" style={{ color: STAGE.gold, fontSize: 13, fontWeight: '900', letterSpacing: 1, textAlign: 'center' }}>{listening ? (multi ? `СЛУШАЙ ВСЕ ${clip.length} ЗВУКА…` : 'СЛУШАЙ ВНИМАТЕЛЬНО…') : phase === 'answer' ? question : ' '}</Text>
        {phase === 'answer' && state.rules.replays > 0 ? (
          <Pressable testID="soundcheck-replay" disabled={state.replaysLeft < 1} onPress={onReplay} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: state.replaysLeft ? '#5B4468' : '#3E3247', borderWidth: 1, borderColor: state.replaysLeft ? STAGE.gold : STAGE.line }}>
            <IconText icon="replay" style={{ color: state.replaysLeft ? STAGE.cream : '#8F7F98', fontSize: 11, fontWeight: '900' }}>ПОСЛУШАТЬ ЕЩЁ РАЗ ({state.replaysLeft})</IconText>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (code === 'chord') {
    const chord = state.rounds[state.round] || [];
    const showing = phase === 'show';
    return (
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Text style={{ color: STAGE.gold, fontSize: 13, fontWeight: '900', letterSpacing: 1 }}>{showing ? (state.rules.blind ? 'СЛУШАЙ АККОРД — КАРТЫ СКРЫТЫ' : 'ЗАПОМНИ СОСТАВ АККОРДА') : phase === 'build' ? 'СОБЕРИ АККОРД НА ПАНЕЛИ' : ' '}</Text>
        {showing && state.rules.blind ? <ListeningWave active reduceMotion={reduceMotion} /> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {chord.map((pad, index) => {
            const filled = state.selection[index];
            const visible = (showing && !state.rules.blind) || phase === 'roundFeedback';
            return (
              <View key={index} style={{ width: 70, height: 86, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: visible ? PADS[pad].color : filled != null ? PADS[filled].color : '#251B2D', borderWidth: 3, borderColor: visible || filled != null ? STAGE.gold : STAGE.line, borderStyle: visible || filled != null ? 'solid' : 'dashed' }}>
                {visible || filled != null ? <Icon name={PADS[visible ? pad : filled].symbol} size={44} /> : <Text style={{ color: STAGE.soft, fontSize: 34, fontWeight: '900' }}>?</Text>}
              </View>
            );
          })}
        </View>
        <Text style={{ color: STAGE.soft, fontSize: 11 }}>{chord.length} инструмента в аккорде</Text>
      </View>
    );
  }

  // mixer
  const { periodMs, basePeriodMs } = mixerConfig(state.round, state.difficulty);
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Icon name="knobs" size={56} />
      <Text style={{ color: STAGE.gold, fontSize: 13, fontWeight: '900', letterSpacing: 1 }}>{phase === 'sweep' ? 'ЛОВИ МОМЕНТ И ЖМИ «СТОП»' : 'ПРОВЕРЯЕМ БАЛАНС…'}</Text>
      <Text style={{ color: STAGE.soft, fontSize: 11 }}>Скорость фейдера: ×{(basePeriodMs / periodMs).toFixed(1)}</Text>
    </View>
  );
}
