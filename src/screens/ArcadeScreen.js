import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import Icon from '../components/Icon';
import PixelCharacter from '../components/PixelCharacter';
import { HeroPanel, LOOK, Meter, PageHeader, Panel, Tag } from '../components/ClubUi';
import { cardStyle, GameButton, Screen, useUiSound } from '../components/ui';
import { ARCADE_DIFFICULTIES, ARCADE_DIFFICULTY_ORDER, arcadeReward, COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { GAME_CODES, normalizeDifficulty, rulesFor, starsFor } from '../arcade/engine';
import ArcadeRun, { GAME_INFO, gameBlurb } from '../arcade/ArcadeRun';
import ArcadeResult from '../arcade/ArcadeResult';
import { EntranceView, FloatingNotes, STAGE } from '../arcade/ArcadeFx';

const DAILY_REWARDED_PLAYS = 3;
const MENU_ORDER = ['rhythm', 'soundcheck', 'chord', 'memory', 'mixer', 'gauntlet'];

const todayKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

// Best result for a game on one difficulty, scaled to that difficulty's max
// score. Uses the all-time records when the store has them, otherwise the
// recent sessions.
export function bestScore(sessions, gameCode, difficulty = 'easy', records = null) {
  const max = rulesFor(gameCode, difficulty).maxScore;
  const recorded = records?.[gameCode]?.[difficulty];
  const ratio = recorded != null ? recorded : (sessions || [])
    .filter((session) => session.game_code === gameCode && (session.difficulty || 'easy') === difficulty)
    .reduce((best, session) => Math.max(best, (session.score || 0) / Math.max(1, session.max_score || 1)), 0);
  return Math.min(max, Math.round(ratio * max));
}

export default function ArcadeScreen() {
  const navigation = useNavigation();
  const playArcade = useGameStore((s) => s.playArcade);
  const arcadeSessions = useGameStore((s) => s.arcadeSessions);
  const arcadeRecords = useGameStore((s) => s.arcadeRecords);
  const difficulty = normalizeDifficulty(useGameStore((s) => s.arcadeDifficulty));
  const setArcadeDifficulty = useGameStore((s) => s.setArcadeDifficulty);
  const settings = useGameStore((s) => s.settings);
  const busy = useGameStore((s) => s.busy);
  const sound = useUiSound();
  const reduceMotion = Boolean(settings.reducedAnimations);

  const [mode, setMode] = useState('menu'); // menu | run | result
  const [game, setGame] = useState(null);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState(null);
  const [interrupted, setInterrupted] = useState(false);
  const savingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  const todayGames = arcadeSessions.filter((session) => session.local_date === todayKey());
  const rewardedToday = todayGames.filter((session) => session.xp_awarded > 0 || session.coins_awarded > 0).length;
  const rewardsLeft = Math.max(0, DAILY_REWARDED_PLAYS - rewardedToday);

  // A run must not keep playing (and spend a rewarded attempt) while the player
  // is on another tab or the app is in the background: abort it without saving.
  const screenFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (mode !== 'run' || (screenFocused && appActive)) return;
    setMode('menu');
    setGame(null);
    setInterrupted(true);
  }, [mode, screenFocused, appActive]);

  const startGame = (code) => {
    if (busy || savingRef.current) return;
    sound('whoosh');
    setInterrupted(false);
    setResult(null);
    setGame(code);
    setRunKey((key) => key + 1);
    setMode('run');
  };

  const backToMenu = () => {
    setMode('menu');
    setGame(null);
    setResult(null);
  };

  const finishRun = async (run) => {
    if (savingRef.current) return;
    savingRef.current = true;
    const base = { score: run.score, maxScore: run.maxScore, bestCombo: run.bestCombo, misses: run.misses, reward: null };
    setResult(base);
    setMode('result');
    try {
      const reward = await playArcade({
        gameCode: run.code, score: run.score, maxScore: run.maxScore, difficulty: run.difficulty,
      });
      if (!mountedRef.current) return;
      setResult({ ...base, reward });
      if (reward.coins > 0) setTimeout(() => sound('coin'), 900);
    } catch (error) {
      if (mountedRef.current) setResult({ ...base, saveError: error.message || 'Попробуй ещё раз.' });
    } finally {
      savingRef.current = false;
    }
  };

  const saving = mode === 'result' && result && !result.reward && !result.saveError;

  const chooseDifficulty = (level) => {
    if (level === difficulty) return;
    sound('click');
    Promise.resolve(setArcadeDifficulty?.(level)).catch(() => {});
  };

  return (
    <Screen>
      <PageHeader
        eyebrow="LIGHT MUSIC CLUB / ARCADE" title="Музыкальная аркада" subtitle={mode === 'menu' ? 'Играй, тренируйся и зарабатывай награды.' : undefined}
        right={<Tag icon="ticket" label={`${rewardsLeft}/${DAILY_REWARDED_PLAYS}`} />}
      />

      {mode === 'run' && game ? (
        <ArcadeRun key={runKey} code={game} difficulty={difficulty} sound={sound} reduceMotion={reduceMotion} onFinish={finishRun} onExit={backToMenu} />
      ) : mode === 'result' && result ? (
        <ArcadeResult code={game} result={result} busy={busy || saving} sound={sound} reduceMotion={reduceMotion} onAgain={() => startGame(game)} onMenu={backToMenu} />
      ) : (
        <ArcadeMenu
          sessions={arcadeSessions}
          records={arcadeRecords}
          difficulty={difficulty}
          onDifficulty={chooseDifficulty}
          rewardsLeft={rewardsLeft}
          interrupted={interrupted}
          reduceMotion={reduceMotion}
          onStart={startGame}
          onAchievements={() => navigation.navigate('Achievements')}
        />
      )}
    </Screen>
  );
}

function ArcadeMenu({ sessions, records, difficulty, onDifficulty, rewardsLeft, interrupted, reduceMotion, onStart, onAchievements }) {
  return (
    <>
      <HeroPanel style={{ alignItems: 'center' }}>
        <FloatingNotes reduceMotion={reduceMotion} />
        <Text style={{ color: STAGE.gold, fontSize: 11, fontWeight: '900', letterSpacing: 2 }}>AFTER SCHOOL ARCADE</Text>
        <Text style={{ color: STAGE.cream, fontSize: 23, fontWeight: '900', marginTop: 5 }}>Время играть!</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
          {Array.from({ length: DAILY_REWARDED_PLAYS }, (_, index) => (
            <View key={index} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, backgroundColor: index < rewardsLeft ? '#5B4468' : '#3A2D44', borderWidth: 1, borderColor: index < rewardsLeft ? STAGE.gold : STAGE.line }}>
              <Icon name="ticket" size={20} style={{ opacity: index < rewardsLeft ? 1 : 0.35 }} />
            </View>
          ))}
        </View>
        <Text style={{ color: STAGE.soft, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 6 }}>{rewardsLeft ? `Попыток с наградой сегодня: ${rewardsLeft}. Играть можно и без них.` : 'Награды на сегодня собраны — играй ради рекордов!'}</Text>
        {interrupted ? <Text testID="arcade-interrupted" style={{ color: STAGE.perfect, fontSize: 12, lineHeight: 17, fontWeight: '900', textAlign: 'center', marginTop: 6 }}>Репетиция прервана: экран аркады был закрыт. Попытка с наградой не потрачена.</Text> : null}
        <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <PixelCharacter memberId="yui" state="happy" size={74} reduceMotion={reduceMotion} />
          <PixelCharacter memberId="ritsu" state="practice" size={80} reduceMotion={reduceMotion} />
          <PixelCharacter memberId="tsumugi" state="happy" size={74} reduceMotion={reduceMotion} />
        </View>
      </HeroPanel>

      <DifficultyPicker value={difficulty} onChange={onDifficulty} />

      <View style={{ gap: 11 }}>
        {MENU_ORDER.filter((code) => GAME_CODES.includes(code)).map((code, index) => (
          <EntranceView key={code} index={index} reduceMotion={reduceMotion}>
            <GameCard code={code} difficulty={difficulty} best={bestScore(sessions, code, difficulty, records)} onPress={() => onStart(code)} />
          </EntranceView>
        ))}
      </View>
      <GameButton title="Достижения клуба" variant="quiet" icon="trophy" onPress={onAchievements} />
    </>
  );
}

function DifficultyPicker({ value, onChange }) {
  const selected = ARCADE_DIFFICULTIES[value] || ARCADE_DIFFICULTIES.easy;
  return (
    <Panel testID="difficulty-picker" title="Сложность" icon="faders" accent="#EBDDF0" right={<Text style={{ color: COLORS.plumDark, fontSize: 12 }}>выше — больше награда</Text>} bodyStyle={{ padding: 12, gap: 9 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {ARCADE_DIFFICULTY_ORDER.map((id) => {
          const level = ARCADE_DIFFICULTIES[id];
          const active = id === value;
          return (
            <Pressable
              key={id}
              testID={`difficulty-${id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Сложность: ${level.label}, награда в ${level.reward} раза`}
              onPress={() => onChange(id)}
              style={({ pressed }) => ({
                flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: 12,
                backgroundColor: active ? (id === 'master' ? '#3A2C42' : level.bg) : '#F4ECE3',
                borderWidth: 2, borderBottomWidth: active ? 2 : 4,
                borderColor: active ? (id === 'master' ? '#F2C46D' : level.text) : '#D9CBC0',
                transform: [{ translateY: active || pressed ? 2 : 0 }],
              })}
            >
              <Icon name={level.icon} size={24} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: active ? level.text : COLORS.muted, fontSize: 11, fontWeight: '900' }}>{level.label}</Text>
              <Text style={{ color: active ? level.text : COLORS.muted, fontSize: 11, fontWeight: '900' }}>×{level.reward}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text testID="difficulty-blurb" style={{ color: COLORS.ink, fontSize: 12, lineHeight: 17 }}>
        <Text style={{ fontWeight: '900' }}>{selected.label}: </Text>{selected.blurb}
      </Text>
    </Panel>
  );
}

function GameCard({ code, difficulty, best, onPress }) {
  const info = GAME_INFO[code];
  const level = ARCADE_DIFFICULTIES[difficulty] || ARCADE_DIFFICULTIES.easy;
  const reward = arcadeReward(code, level.id, 1);
  const max = rulesFor(code, level.id).maxScore;
  const stars = starsFor(best, max);
  const narrow = useWindowDimensions().width < 350; // keep long game names in one piece
  return (
    <Pressable
      testID={`arcade-game-${code}`}
      accessibilityRole="button"
      accessibilityLabel={`Играть: ${info.title}, сложность ${level.label}`}
      onPress={onPress}
      style={({ pressed }) => ({
        ...cardStyle(pressed), flexDirection: 'row', alignItems: 'center', gap: narrow ? 9 : 12, padding: narrow ? 9 : 12,
      })}
    >
      <View style={{ width: narrow ? 50 : 66, height: narrow ? 50 : 66, borderRadius: 15, backgroundColor: info.tile, borderWidth: 2, borderColor: COLORS.plumDark, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={info.icon} size={narrow ? 34 : 44} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: COLORS.ink, fontSize: narrow ? 14 : 15, fontWeight: '900' }}>{info.title}</Text>
        <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 16 }}>{gameBlurb(code, level.id)}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <Tag icon={level.icon} label={level.label} color={level.bg} textColor={level.text} />
          <Text testID={`arcade-reward-${code}`} style={{ color: COLORS.plum, fontSize: 12, fontWeight: '900' }}>до {reward.xp} XP · {reward.coins} монет</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <View style={{ flex: 1 }}><Meter value={(best / max) * 100} color={COLORS.gold} height={10} /></View>
          <Text style={{ color: COLORS.muted, fontSize: 11, fontWeight: '900' }}>Рекорд {best}/{max}</Text>
          <View style={{ flexDirection: 'row', gap: 1 }}>{[0, 1, 2].map((index) => <Icon key={index} name={index < stars ? 'star' : 'star_empty'} size={13} />)}</View>
        </View>
      </View>
      <View style={{ width: narrow ? 36 : 42, height: narrow ? 36 : 42, borderRadius: 21, backgroundColor: LOOK.gold, borderWidth: 2, borderColor: '#6B4A1F', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={narrow ? 20 : 24} style={{ marginLeft: 3 }} />
      </View>
    </Pressable>
  );
}
