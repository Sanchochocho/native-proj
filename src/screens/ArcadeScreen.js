import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import { GameButton, PixelPanel, ProgressBar, Screen, Pill } from '../components/ui';
import { ARCADE_GAMES, COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { useUiSound } from '../components/ui';

const PADS = [
  { id: 0, name: 'ГИТАРА', symbol: '🎸', color: '#F4D6D4', sound: 'guitar' },
  { id: 1, name: 'БАС', symbol: '🎵', color: '#DCE7F2', sound: 'bass' },
  { id: 2, name: 'БАРАБАНЫ', symbol: '🥁', color: '#F5E7C8', sound: 'drums' },
  { id: 3, name: 'КЛАВИШИ', symbol: '🎹', color: '#E5DDF0', sound: 'keys' },
];

const todayKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

function randomPattern(length) {
  return Array.from({ length }, () => Math.floor(Math.random() * PADS.length));
}

function randomChord(size = 3) {
  const chord = new Set();
  while (chord.size < size) chord.add(Math.floor(Math.random() * PADS.length));
  return [...chord];
}

function getBeatConfig(gameCode, round) {
  const durationMs = gameCode === 'gauntlet' ? Math.max(620, 1000 - round * 30) : 1300;
  return { durationMs, targetMs: Math.round(durationMs * 0.42) };
}

function scoreBeat(elapsedMs, gameCode, round) {
  const { targetMs } = getBeatConfig(gameCode, round);
  const distance = Math.abs(elapsedMs - targetMs);
  if (distance <= (gameCode === 'gauntlet' ? 95 : 140)) return 2;
  if (distance <= (gameCode === 'gauntlet' ? 300 : 420)) return 1;
  return 0;
}

function randomMixerTarget(round) {
  const low = round < 2 ? 2 : 1;
  const high = round < 2 ? 8 : 9;
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

function randomMixerValue(target) {
  const value = Math.floor(Math.random() * 9) + 1;
  return value === target ? (value >= 8 ? value - 2 : value + 2) : value;
}

function rewardSummary(gameCode) {
  const reward = ARCADE_GAMES[gameCode];
  return `${reward.difficulty.toUpperCase()} · ДО ${reward.maxXp} XP И ${reward.maxCoins} МОНЕТ`;
}

export default function ArcadeScreen({ route }) {
  const navigation = useNavigation();
  const playArcade = useGameStore((s) => s.playArcade);
  const finishQuest = useGameStore((s) => s.finishQuest);
  const linkedQuest = useGameStore((s) => s.quests.find((quest) => quest.id === route?.params?.questId));
  const arcadeSessions = useGameStore((s) => s.arcadeSessions);
  const settings = useGameStore((s) => s.settings);
  const busy = useGameStore((s) => s.busy);
  const sound = useUiSound();
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const [game, setGame] = useState(null);
  const [phase, setPhase] = useState('menu');
  const [pattern, setPattern] = useState([]);
  const [step, setStep] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [flashPad, setFlashPad] = useState(null);
  const [chord, setChord] = useState([]);
  const [chordSelection, setChordSelection] = useState([]);
  const [strikes, setStrikes] = useState(0);
  const [beatProgress, setBeatProgress] = useState(0);
  const [mixerTarget, setMixerTarget] = useState(5);
  const [mixerValue, setMixerValue] = useState(5);
  const [message, setMessage] = useState('Выбери игру и отправляйся на репетицию!');
  const [result, setResult] = useState(null);
  const [interrupted, setInterrupted] = useState(false);
  const timerRef = useRef(null);
  const beatStartedAtRef = useRef(0);
  const finishedRef = useRef(false);
  const finishRef = useRef(() => {});

  const todayGames = arcadeSessions.filter((session) => session.local_date === todayKey());
  const rewardedToday = todayGames.filter((session) => session.xp_awarded > 0 || session.coins_awarded > 0).length;
  const rewardsLeft = Math.max(0, 3 - rewardedToday);

  const finishRun = async (score, maxScore) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimeout(timerRef.current);
    setPhase('result');
    setFlashPad(null);
    setBeatProgress(0);
    setResult({ score, maxScore, reward: null });
    sound(score / maxScore >= 0.65 ? 'success' : 'miss');
    try {
      const reward = await playArcade({
        gameCode: game || 'rhythm', score, maxScore,
        linkedQuestId: linkedQuest?.status === 'active' ? linkedQuest.id : null,
      });
      let questReward = null;
      let questError = null;
      const passed = score / Math.max(1, maxScore) >= 0.6;
      if (linkedQuest?.status === 'active' && passed) {
        try {
          questReward = await finishQuest(linkedQuest.id, { arcadeSessionId: reward.sessionId });
        } catch (error) {
          questError = error.message || 'Не удалось завершить связанную миссию.';
        }
      }
      setResult({ score, maxScore, reward, questReward, questError, linkedQuestTitle: linkedQuest?.title || null, questPassed: Boolean(questReward) });
      if (reward.coins > 0 || questReward?.coins > 0) sound('coin');
    } catch (error) {
      Alert.alert('Не удалось сохранить результат', error.message || 'Попробуй ещё раз.');
    }
  };
  finishRef.current = finishRun;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // A run must not keep playing (and spend a rewarded attempt) while the player
  // is on another tab or the app is in the background: abort it without saving.
  const screenFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  const isPlaying = phase !== 'menu' && phase !== 'result';
  useEffect(() => {
    if (!isPlaying || (screenFocused && appActive)) return;
    clearTimeout(timerRef.current);
    finishedRef.current = true;
    setPhase('menu');
    setGame(null);
    setFlashPad(null);
    setBeatProgress(0);
    setInterrupted(true);
  }, [isPlaying, screenFocused, appActive]);

  useEffect(() => {
    if (phase === 'rhythm') {
      beatStartedAtRef.current = Date.now();
      setBeatProgress(0);
      setFlashPad(pattern[step]);
      soundRef.current(PADS[pattern[step]].sound);
      setMessage(game === 'gauntlet'
        ? `Раунд ${step + 1}/${pattern.length}: дождись бита и попади точно.`
        : `Такт ${step + 1}/${pattern.length}: поймай сильную долю.`);
      const beatConfig = getBeatConfig(game, step);
      const beatMeter = setInterval(() => {
        setBeatProgress(Math.min(1, (Date.now() - beatStartedAtRef.current) / beatConfig.durationMs));
      }, 40);
      timerRef.current = setTimeout(() => {
        setMisses((value) => value + 1);
        if (step >= pattern.length - 1) finishRef.current(hits, pattern.length * 2);
        else setStep((value) => value + 1);
      }, beatConfig.durationMs);
      return () => { clearTimeout(timerRef.current); clearInterval(beatMeter); };
    }
    if (phase === 'showing') {
      setFlashPad(pattern[step]);
      soundRef.current(PADS[pattern[step]].sound);
      setMessage('Слушай последовательность и запоминай инструменты.');
      // Light the pad, then leave a short dark gap so two identical notes in a
      // row are seen as two separate flashes.
      timerRef.current = setTimeout(() => {
        setFlashPad(null);
        timerRef.current = setTimeout(() => {
          if (step >= pattern.length - 1) {
            setStep(0);
            setPhase('memory-input');
            setMessage('Твоя очередь: повтори всю цепочку.');
          } else setStep((value) => value + 1);
        }, 170);
      }, 520);
      return () => clearTimeout(timerRef.current);
    }
    if (phase === 'chord-showing') {
      // pattern[step] is this round's chord: an array of pad ids.
      const roundChord = Array.isArray(pattern[step]) ? pattern[step] : [];
      roundChord.forEach((padId) => soundRef.current(PADS[padId].sound));
      setMessage(`Запомни состав аккорда ${step + 1}/${pattern.length}.`);
      timerRef.current = setTimeout(() => {
        setPhase('chord');
        setMessage('Теперь собери его на панели инструментов.');
      }, 1350);
      return () => clearTimeout(timerRef.current);
    }
    if (phase === 'soundcheck-listen') {
      setFlashPad(null);
      setMessage(`Слушай тембр, раунд ${step + 1}/${pattern.length}.`);
      soundRef.current(PADS[pattern[step]].sound);
      timerRef.current = setTimeout(() => {
        setPhase('soundcheck-answer');
        setMessage('Какой инструмент ты услышала?');
      }, 1150);
      return () => clearTimeout(timerRef.current);
    }
    return undefined;
  }, [phase, step, pattern, game]);

  const startGame = (code) => {
    clearTimeout(timerRef.current);
    finishedRef.current = false;
    setInterrupted(false);
    setGame(code);
    setHits(0);
    setMisses(0);
    setResult(null);
    setStep(0);
    setFlashPad(null);
    setChordSelection([]);
    setStrikes(0);
    if (code === 'chord') {
      const rounds = Array.from({ length: 5 }, (_, round) => randomChord(round < 2 ? 2 : 3));
      setPattern(rounds);
      setChord(rounds[0]);
      setPhase('chord-showing');
      setMessage('Запомни состав аккорда. Три ошибки — и репетиция закончится.');
      return;
    }
    if (code === 'memory') {
      setPattern(randomPattern(3));
      setPhase('showing');
      setMessage('Пять уровней: цепочка становится длиннее после каждого успеха.');
    } else if (code === 'soundcheck') {
      setPattern(randomPattern(8));
      setPhase('soundcheck-listen');
      setMessage('Слушай один звук и узнай инструмент по тембру.');
    } else if (code === 'mixer') {
      setPattern(Array.from({ length: 5 }, (_, index) => index));
      const target = randomMixerTarget(0);
      setMixerTarget(target);
      setMixerValue(randomMixerValue(target));
      setPhase('mixer');
      setMessage('Сведи свой уровень с золотым эталоном.');
    } else {
      setPattern(randomPattern(code === 'gauntlet' ? 12 : 8));
      setPhase('rhythm');
      setMessage(code === 'gauntlet' ? 'Серия ускоряется. Жди бит перед каждым нажатием.' : 'Попади в сильную долю: точность важнее скорости.');
    }
  };

  const tapPad = (padId) => {
    if (phase !== 'rhythm' && phase !== 'memory-input' && phase !== 'chord' && phase !== 'soundcheck-answer') return;
    sound(PADS[padId].sound);
    if (phase === 'chord') {
      if (chordSelection.includes(padId)) return;
      const selection = [...chordSelection, padId];
      const wrongPick = !chord.includes(padId);
      if (wrongPick) {
        const nextStrikes = strikes + 1;
        setStrikes(nextStrikes);
        setMisses((value) => value + 1);
        setChordSelection([]);
        if (nextStrikes >= 3) finishRun(hits, pattern.length);
        else setMessage(`Инструмент не подходит. Ошибка ${nextStrikes}/3 — попробуй этот аккорд ещё раз.`);
        return;
      }
      setChordSelection(selection);
      if (selection.length === chord.length) {
        clearTimeout(timerRef.current);
        const nextHits = hits + 1;
        setHits(nextHits);
        if (step >= pattern.length - 1) finishRun(nextHits, pattern.length);
        else {
          setStep((value) => value + 1);
          setChordSelection([]);
          setChord(pattern[step + 1]);
          setPhase('chord-showing');
          setMessage(`Аккорд собран! Запомни следующий, ${step + 2}/${pattern.length}.`);
        }
      }
      return;
    }
    if (phase === 'soundcheck-answer') {
      const isCorrect = pattern[step] === padId;
      if (!isCorrect) {
        const nextStrikes = strikes + 1;
        setMisses((value) => value + 1);
        setStrikes(nextStrikes);
        if (nextStrikes >= 3) finishRun(hits, pattern.length);
        else {
          setPhase('soundcheck-listen');
          setMessage(`Не тот тембр. Ошибка ${nextStrikes}/3 — послушай ещё раз.`);
        }
        return;
      }

      const nextHits = hits + 1;
      setHits(nextHits);
      if (step >= pattern.length - 1) finishRun(nextHits, pattern.length);
      else {
        setStep((value) => value + 1);
        setPhase('soundcheck-listen');
        setMessage('Верно! Слушай следующий инструмент.');
      }
      return;
    }
    if (phase === 'rhythm') {
      clearTimeout(timerRef.current);
      const elapsed = Date.now() - beatStartedAtRef.current;
      const targetMs = getBeatConfig(game, step).targetMs;
      const timingPoints = scoreBeat(elapsed, game, step);
      const correctInstrument = pattern[step] === padId;
      const points = correctInstrument ? timingPoints : 0;
      const nextHits = hits + points;
      setHits(nextHits);
      if (points === 0) setMisses((value) => value + 1);
      setFlashPad(points > 0 ? padId : null);
      setMessage(!correctInstrument
        ? 'Не тот инструмент — слушай следующий такт.'
        : points === 2
          ? 'Идеально в долю! +2 очка.'
          : points === 1
            ? 'В такт! +1 очко.'
            : elapsed < targetMs ? 'Слишком рано — дождись сильной доли.' : 'Опоздала — соберись на следующий такт.');
      if (step >= pattern.length - 1) finishRun(nextHits, pattern.length * 2);
      else setStep((value) => value + 1);
      return;
    }

    const isCorrect = pattern[step] === padId;
    if (!isCorrect) {
      const nextStrikes = strikes + 1;
      setMisses((value) => value + 1);
      setStrikes(nextStrikes);
      if (game === 'memory' && nextStrikes < 2) {
        setStep(0);
        setPhase('showing');
        setMessage('Одна ошибка. Послушай эту цепочку ещё раз и попробуй снова.');
      } else {
        finishRun(hits, game === 'memory' ? 5 : pattern.length);
      }
      return;
    }

    if (game === 'memory' && step >= pattern.length - 1) {
      const nextLevel = hits + 1;
      setHits(nextLevel);
      if (nextLevel >= 5) finishRun(5, 5);
      else {
        setPattern(randomPattern(nextLevel + 3));
        setStep(0);
        setPhase('showing');
        setMessage(`Уровень ${nextLevel + 1}/5: цепочка стала длиннее.`);
      }
      return;
    }

    if (game === 'memory') {
      setFlashPad(padId);
      setMessage('Верно. Продолжай цепочку.');
      setStep((value) => value + 1);
      return;
    }

    setHits((value) => value + 1);
    setFlashPad(padId);
    setMessage('Верно! Запомнила ноту.');
    if (step >= pattern.length - 1) finishRun(hits + 1, pattern.length);
    else setStep((value) => value + 1);
  };

  const adjustMixer = (amount) => {
    sound('click');
    setMixerValue((value) => Math.max(1, Math.min(9, value + amount)));
  };

  const submitMix = () => {
    const distance = Math.abs(mixerValue - mixerTarget);
    const points = distance === 0 ? 2 : distance <= 1 ? 1 : 0;
    const nextHits = hits + points;
    setHits(nextHits);
    if (points === 0) setMisses((value) => value + 1);
    setMessage(points === 2 ? 'Чистый микс! Идеально в цель.' : points === 1 ? 'Почти попала в баланс.' : 'Микс перегружен — попробуй точнее в следующем раунде.');
    if (step >= pattern.length - 1) {
      finishRun(nextHits, pattern.length * 2);
      return;
    }
    const nextStep = step + 1;
    const target = randomMixerTarget(nextStep);
    setStep(nextStep);
    setMixerTarget(target);
    setMixerValue(randomMixerValue(target));
  };

  const backToMenu = () => {
    clearTimeout(timerRef.current);
    if (route?.params?.questId) navigation.setParams({ questId: undefined });
    setPhase('menu');
    setGame(null);
    setResult(null);
    setFlashPad(null);
    setMessage('Выбери игру и отправляйся на репетицию!');
  };

  const activeBeat = getBeatConfig(game, step);
  const beatTargetPercent = `${(activeBeat.targetMs / activeBeat.durationMs) * 100}%`;
  const gameLabel = ({
    rhythm: 'RHYTHM PRACTICE', soundcheck: 'SOUND DETECTIVE', chord: 'CHORD BUILDER',
    mixer: 'MIX ENGINEER', memory: 'MUSIC MEMORY', gauntlet: 'SPEED RUSH',
  })[game] || 'ARCADE';
  const roundLabel = game === 'memory'
    ? `УРОВЕНЬ ${Math.min(5, hits + 1)} / 5`
    : `${game === 'mixer' ? 'МИКС' : game === 'soundcheck' ? 'СЛУХ' : game === 'chord' ? 'АККОРД' : game === 'gauntlet' ? 'РАУНД' : 'ТАКТ'} ${step + 1} / ${pattern.length}`;
  const gameProgress = game === 'memory' ? (hits / 5) * 100 : (step / Math.max(1, pattern.length)) * 100;

  return (
    <Screen contentStyle={{ gap: 13 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>LIGHT MUSIC CLUB / ARCADE</Text>
          <Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 3 }}>Музыкальная аркада</Text>
          <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>Играй, тренируйся и зарабатывай награды</Text>
          {linkedQuest?.status === 'active' ? <Text style={{ color: COLORS.plum, fontSize: 10, fontWeight: '900', marginTop: 5 }}>МИССИЯ: {linkedQuest.title}</Text> : null}
        </View>
        <Pill label={`${rewardsLeft}/3 НАГРАД`} color={COLORS.goldLight} textColor="#8C682F" />
      </View>

      {phase === 'menu' ? (
        <>
          <PixelPanel dark style={{ alignItems: 'center', paddingVertical: 17 }}>
            <Text style={{ color: '#F7DCE2', fontSize: 9, fontWeight: '900', letterSpacing: 2 }}>AFTER SCHOOL ARCADE</Text>
            <Text style={{ color: '#FFF5E9', fontSize: 21, fontWeight: '900', marginTop: 7 }}>Время играть!</Text>
            <Text style={{ color: '#E1D4E5', fontSize: 10, textAlign: 'center', marginTop: 5 }}>Каждый день доступны 3 попытки с наградами. Играть можно и после них.</Text>
            {interrupted ? <Text style={{ color: '#F7E4B8', fontSize: 10, fontWeight: '900', textAlign: 'center', marginTop: 6 }}>Репетиция прервана: экран аркады был закрыт. Попытка с наградой не потрачена.</Text> : null}
            <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <PixelCharacter memberId="yui" state="happy" size={78} reduceMotion={settings.reducedAnimations} />
              <PixelCharacter memberId="ritsu" state="practice" size={78} reduceMotion={settings.reducedAnimations} />
              <PixelCharacter memberId="tsumugi" state="happy" size={78} reduceMotion={settings.reducedAnimations} />
            </View>
          </PixelPanel>

          <View style={{ gap: 10 }}>
            <Pressable onPress={() => startGame('rhythm')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#F4D8D9', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>🥁</Text>
                <Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>BEAT</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Ритм-репетиция</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>8 тактов. Попади в сильную долю: точное нажатие даёт двойные очки.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>{rewardSummary('rhythm')}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('soundcheck')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#E4E7F4', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>🎧</Text><Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>EAR</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Инструментальный детектив</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>8 раундов на слух: угадай инструмент по одному звучанию. Три ошибки — предел.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>{rewardSummary('soundcheck')}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('chord')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#DFEBDD', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>🎼</Text><Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>CHORDS</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Собери аккорд</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>5 раундов: состав аккорда растёт с двух до трёх инструментов. Есть 3 ошибки.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>{rewardSummary('chord')}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('mixer')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#DCE9E6', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>🎚️</Text><Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>MIX</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Сведение микса</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>5 раундов с фейдерами: совмести свой уровень с эталоном, не нажимая на ноты.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>{rewardSummary('mixer')}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('memory')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#E2E0F0', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>🎼</Text>
                <Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>MEMORY</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Музыкальная память</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>Пройди 5 уровней: цепочка растёт, а на ошибку даётся одна попытка.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>{rewardSummary('memory')}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('gauntlet')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#F5E2C9', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>⚡</Text><Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>RUSH</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Скоростной раунд</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>12 тактов, темп ускоряется. Держи точность до финала.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>{rewardSummary('gauntlet')}</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>
          </View>

          <PixelPanel padding={11}>
            <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 11 }}>Рекорд клуба</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1, backgroundColor: '#F5E9E6', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Ритм-репетиция</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'rhythm', 16)}/16</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EBE8F2', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Музыкальная память</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'memory')}/5</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1, backgroundColor: '#E9F0E5', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Собери аккорд</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'chord')}/5</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F8EAD5', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Скоростной раунд</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'gauntlet', 24)}/24</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1, backgroundColor: '#E4E7F4', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Инструментальный детектив</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'soundcheck', 8)}/8</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#DCE9E6', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Сведение микса</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'mixer', 10)}/10</Text>
              </View>
            </View>
          </PixelPanel>
          <GameButton title="ДОСТИЖЕНИЯ КЛУБА" variant="pixel" icon="🏆" onPress={() => navigation.navigate('Achievements')} />
        </>
      ) : phase === 'result' ? (
        <PixelPanel dark style={{ alignItems: 'center', padding: 20, gap: 11 }}>
          <Text style={{ color: '#F8E3BC', fontSize: 10, fontWeight: '900', letterSpacing: 2 }}>РЕПЕТИЦИЯ ЗАВЕРШЕНА</Text>
          <Text style={{ color: '#FFF8EE', fontSize: 27, fontWeight: '900' }}>{result?.score ?? 0} / {result?.maxScore ?? 0}</Text>
          <ProgressBar value={result ? (result.score / result.maxScore) * 100 : 0} color={COLORS.mint} track="#66566A" height={12} />
          <Text style={{ color: '#E5D9E8', fontSize: 11, textAlign: 'center' }}>{result && result.score === result.maxScore ? 'Идеальное исполнение! Клуб гордится тобой!' : 'Хорошая попытка! С каждой репетицией будет лучше.'}</Text>
          {result?.reward ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 }}>
              <Pill label={result.reward.difficulty.toUpperCase()} color={COLORS.lavenderLight} textColor={COLORS.plum} />
              <Pill label={`+${result.reward.xp} XP`} color="#E0F0DE" textColor="#426D4B" />
              <Pill label={`+${result.reward.coins} МОНЕТ`} color="#F8E9C8" textColor="#8A642A" />
            </View>
          ) : <Text style={{ color: '#E4D5E4', fontSize: 9, textAlign: 'center' }}>{busy ? 'Сохраняем результат...' : 'Награда будет показана после сохранения.'}</Text>}
          {result?.reward && !result.reward.rewarded ? <Text style={{ color: '#E4D5E4', fontSize: 9, textAlign: 'center' }}>Сегодня лимит наград уже использован. Играть всё равно можно!</Text> : null}
          {result?.linkedQuestTitle ? (
            <View style={{ width: '100%', backgroundColor: result.questPassed ? '#435C4E' : '#5E4D65', borderWidth: 1, borderColor: '#C8AFC4', padding: 9, gap: 5 }}>
              <Text style={{ color: '#FFF4E6', fontSize: 9, fontWeight: '900' }}>МУЗЫКАЛЬНАЯ МИССИЯ</Text>
              <Text style={{ color: '#FFF4E6', fontSize: 10 }}>{result.linkedQuestTitle}</Text>
              {result.questPassed ? (
                <Text style={{ color: '#E2F0DF', fontSize: 10, fontWeight: '900' }}>МИССИЯ ВЫПОЛНЕНА · +{result.questReward.xp} XP · +{result.questReward.coins} МОНЕТ · +{result.questReward.bond} BOND</Text>
              ) : result.questError ? (
                <Text style={{ color: '#F5D9D9', fontSize: 9 }}>Не удалось закрыть миссию: {result.questError}</Text>
              ) : (
                <Text style={{ color: '#F6E6C9', fontSize: 9 }}>Для завершения миссии нужно набрать не менее 60%. Попробуй ещё раз.</Text>
              )}
            </View>
          ) : null}
          <GameButton title="ЕЩЁ РАЗ" icon="↻" variant="soft" style={{ width: '100%', marginTop: 6 }} disabled={busy} onPress={() => startGame(game)} />
          <GameButton title="В АРКАДУ" variant="ghost" style={{ width: '100%' }} disabled={busy} onPress={backToMenu} />
        </PixelPanel>
      ) : (
        <>
          <PixelPanel dark style={{ alignItems: 'center', padding: 14, gap: 8 }}>
            <Text style={{ color: '#F6DDE3', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>{gameLabel}</Text>
            <Text style={{ color: '#FFF8EE', fontSize: 19, fontWeight: '900' }}>{roundLabel}</Text>
            <View style={{ width: '100%' }}><ProgressBar value={gameProgress} color={COLORS.gold} track="#66566A" height={9} /></View>
            <Text style={{ color: '#E6D9E9', fontSize: 10, textAlign: 'center' }}>{message}</Text>
            {phase === 'rhythm' ? (
              <View style={{ width: '100%', gap: 4 }}>
                <View style={{ height: 14, width: '100%', backgroundColor: '#66566A', borderWidth: 1, borderColor: '#C8AFC4', overflow: 'hidden' }}>
                  <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, beatProgress * 100)}%`, backgroundColor: COLORS.rose }} />
                  <View style={{ position: 'absolute', left: beatTargetPercent, top: 0, bottom: 0, width: 3, backgroundColor: COLORS.gold }} />
                </View>
                <Text style={{ color: '#F7E4B8', fontSize: 8, fontWeight: '900', textAlign: 'center' }}>НАЖМИ НА ИНСТРУМЕНТ У ЗОЛОТОЙ МЕТКИ</Text>
              </View>
            ) : null}
            <View style={{ minHeight: 82, alignItems: 'center', justifyContent: 'center' }}>
              {phase === 'chord-showing' ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>{chord.map((id) => <Text key={id} style={{ fontSize: 38 }}>{PADS[id].symbol}</Text>)}</View>
              ) : phase === 'chord' ? (
                <Text style={{ color: '#FFF8EE', fontSize: 36 }}>♫ ? ♫</Text>
              ) : phase === 'showing' ? (
                <Text style={{ fontSize: 52, color: '#FFF8EE' }}>{flashPad != null ? PADS[flashPad]?.symbol : '♫'}</Text>
              ) : phase === 'soundcheck-listen' ? (
                <View style={{ alignItems: 'center', gap: 2 }}><Text style={{ fontSize: 48 }}>🎧</Text><Text style={{ color: '#F7E4B8', fontSize: 9, fontWeight: '900' }}>СЛУШАЙ</Text></View>
              ) : phase === 'soundcheck-answer' ? (
                <View style={{ alignItems: 'center', gap: 2 }}><Text style={{ fontSize: 45 }}>❔</Text><Text style={{ color: '#F7E4B8', fontSize: 9, fontWeight: '900' }}>ЧТО ЗВУЧАЛО?</Text></View>
              ) : phase === 'mixer' ? (
                <View style={{ alignItems: 'center', gap: 2 }}><Text style={{ fontSize: 46 }}>🎚️</Text><Text style={{ color: '#F7E4B8', fontSize: 9, fontWeight: '900' }}>СВЕДИ БАЛАНС</Text></View>
              ) : phase === 'rhythm' ? (
                <View style={{ alignItems: 'center', gap: 3 }}>
                  <Text style={{ color: '#F7E4B8', fontSize: 34 }}>{PADS[pattern[step]]?.symbol || '♫'}</Text>
                  <Text style={{ color: '#E6D9E9', fontSize: 9, fontWeight: '900' }}>НАЖМИ ЭТОТ ИНСТРУМЕНТ</Text>
                </View>
              ) : (
                <Text style={{ color: '#FFF8EE', fontSize: 36 }}>♫ ? ♫</Text>
              )}
            </View>
            <Text style={{ color: '#E6D9E9', fontSize: 9 }}>Очки: {hits} · Ошибки: {misses}{game === 'memory' ? ` · Ошибки памяти: ${strikes}/2` : game === 'chord' || game === 'soundcheck' ? ` · Ошибки: ${strikes}/3` : game === 'mixer' ? ` · Фейдер ${mixerValue}/9` : ''}</Text>
          </PixelPanel>

          {game === 'mixer' ? (
            <PixelPanel dark style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#FFF8EE', fontSize: 11, fontWeight: '900' }}>ЗОЛОТОЙ ЭТАЛОН</Text>
                <Text style={{ color: '#F7E4B8', fontSize: 10, fontWeight: '900' }}>{mixerTarget * 10}%</Text>
              </View>
              <View style={{ height: 18, backgroundColor: '#5C4A63', borderWidth: 1, borderColor: '#B8A4BC', overflow: 'hidden' }}>
                <View style={{ width: `${mixerTarget * 10}%`, height: '100%', backgroundColor: COLORS.gold }} />
                <View style={{ position: 'absolute', left: `${mixerTarget * 10}%`, top: -2, bottom: -2, width: 3, backgroundColor: '#FFF5D6' }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 }}>
                <Text style={{ color: '#FFF8EE', fontSize: 11, fontWeight: '900' }}>ТВОЙ МИКС</Text>
                <Text style={{ color: '#F2C7D2', fontSize: 10, fontWeight: '900' }}>{mixerValue * 10}%</Text>
              </View>
              <View style={{ height: 18, backgroundColor: '#5C4A63', borderWidth: 1, borderColor: '#B8A4BC', overflow: 'hidden' }}>
                <View style={{ width: `${mixerValue * 10}%`, height: '100%', backgroundColor: COLORS.rose }} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable disabled={mixerValue <= 1} onPress={() => adjustMixer(-1)} style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5DCE1', borderWidth: 2, borderColor: COLORS.plumDark, opacity: mixerValue <= 1 ? 0.45 : 1 }}><Text style={{ color: COLORS.plum, fontSize: 24, fontWeight: '900' }}>−</Text></Pressable>
                <View style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: '#FFF8EE', fontSize: 10, fontWeight: '900' }}>УРОВЕНЬ ФЕЙДЕРА</Text><Text style={{ color: '#F2C7D2', fontSize: 21, fontWeight: '900', marginTop: 2 }}>{mixerValue}</Text></View>
                <Pressable disabled={mixerValue >= 9} onPress={() => adjustMixer(1)} style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5DCE1', borderWidth: 2, borderColor: COLORS.plumDark, opacity: mixerValue >= 9 ? 0.45 : 1 }}><Text style={{ color: COLORS.plum, fontSize: 24, fontWeight: '900' }}>+</Text></Pressable>
              </View>
              <Text style={{ color: '#DCCFE2', fontSize: 9, textAlign: 'center' }}>Чем ближе розовый уровень к золотой метке, тем выше очки.</Text>
              <GameButton title="ЗАФИКСИРОВАТЬ МИКС" icon="✓" variant="gold" onPress={submitMix} />
            </PixelPanel>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
              {PADS.map((pad) => {
                const highlighted = flashPad === pad.id && (phase === 'showing' || phase === 'rhythm');
                const enabled = phase === 'rhythm' || phase === 'memory-input' || phase === 'chord' || phase === 'soundcheck-answer';
                return (
                  <Pressable key={pad.id} disabled={!enabled} onPress={() => tapPad(pad.id)} style={{ width: '48%', minHeight: 112, flexGrow: 1, backgroundColor: highlighted ? '#FFF4C9' : pad.color, borderWidth: 3, borderColor: highlighted ? '#A77532' : COLORS.plumDark, borderRadius: 4, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.8 }}>
                    <Text style={{ fontSize: 34 }}>{chordSelection.includes(pad.id) ? '✓' : pad.symbol}</Text>
                    <Text style={{ color: COLORS.plum, fontSize: 10, fontWeight: '900', marginTop: 7 }}>{pad.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          <GameButton title="ВЫЙТИ ИЗ ИГРЫ" variant="ghost" onPress={backToMenu} />
        </>
      )}
    </Screen>
  );
}

function bestScore(sessions, gameCode, targetMax = 5) {
  return sessions.filter((session) => session.game_code === gameCode).reduce((best, session) => {
    const score = Math.round(((session.score || 0) / Math.max(1, session.max_score || 1)) * targetMax);
    return Math.max(best, score);
  }, 0);
}
