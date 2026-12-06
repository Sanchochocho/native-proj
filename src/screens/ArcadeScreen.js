import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import { GameButton, PixelPanel, ProgressBar, Screen, Pill } from '../components/ui';
import { COLORS } from '../utils/constants';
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

function randomChord() {
  const chord = new Set();
  while (chord.size < 3) chord.add(Math.floor(Math.random() * PADS.length));
  return [...chord];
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
  const [game, setGame] = useState(null);
  const [phase, setPhase] = useState('menu');
  const [pattern, setPattern] = useState([]);
  const [step, setStep] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [flashPad, setFlashPad] = useState(null);
  const [chord, setChord] = useState([]);
  const [chordSelection, setChordSelection] = useState([]);
  const [message, setMessage] = useState('Выбери игру и отправляйся на репетицию!');
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);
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
      if (reward.newlyUnlockedMembers?.length || questReward?.newlyUnlockedMembers?.length) sound('unlock');
      else if (reward.coins > 0 || questReward?.coins > 0) sound('coin');
    } catch (error) {
      Alert.alert('Не удалось сохранить результат', error.message || 'Попробуй ещё раз.');
    }
  };
  finishRef.current = finishRun;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (phase === 'rhythm') {
      setMessage(`Твой ход ${step + 1} из ${pattern.length}. Нажми на нужный инструмент!`);
      timerRef.current = setTimeout(() => {
        setMisses((value) => value + 1);
        if (step >= pattern.length - 1) finishRef.current(hits, pattern.length);
        else setStep((value) => value + 1);
      }, game === 'gauntlet' ? 850 : 1450);
      return () => clearTimeout(timerRef.current);
    }
    if (phase === 'showing') {
      setFlashPad(pattern[step]);
      setMessage('Смотри внимательно и запомни последовательность.');
      timerRef.current = setTimeout(() => {
        setFlashPad(null);
        if (step >= pattern.length - 1) {
          setStep(0);
          setPhase('memory-input');
          setMessage('Теперь повтори последовательность!');
        } else setStep((value) => value + 1);
      }, 690);
      return () => clearTimeout(timerRef.current);
    }
    return undefined;
  }, [phase, step, pattern, hits]);

  const startGame = (code) => {
    clearTimeout(timerRef.current);
    finishedRef.current = false;
    setGame(code);
    setHits(0);
    setMisses(0);
    setResult(null);
    setStep(0);
    setFlashPad(null);
    setChordSelection([]);
    if (code === 'chord') {
      const rounds = Array.from({ length: 5 }, randomChord);
      setPattern(rounds);
      setChord(rounds[0]);
      setPhase('chord');
      setMessage('Собери аккорд: выбери все показанные инструменты.');
      return;
    }
    if (code === 'memory') {
      setPattern(randomPattern(5));
      setPhase('showing');
      setMessage('Смотри на подсказки!');
    } else {
      setPattern(randomPattern(code === 'gauntlet' ? 12 : 8));
      setPhase('rhythm');
      setMessage(code === 'gauntlet' ? 'Скоростной режим: 12 нот, времени на ответ меньше!' : 'Поймай ритм!');
    }
  };

  const tapPad = (padId) => {
    if (phase !== 'rhythm' && phase !== 'memory-input' && phase !== 'chord') return;
    sound(PADS[padId].sound);
    if (phase === 'chord') {
      if (chordSelection.includes(padId)) return;
      const selection = [...chordSelection, padId];
      setChordSelection(selection);
      const correct = selection.every((id) => chord.includes(id));
      if (!correct) {
        finishRun(hits, pattern.length);
      } else if (selection.length === chord.length) {
        const nextHits = hits + 1;
        setHits(nextHits);
        if (step >= pattern.length - 1) finishRun(nextHits, pattern.length);
        else {
          setStep((value) => value + 1);
          setChordSelection([]);
          setChord(pattern[step + 1]);
        }
      }
      return;
    }
    if (phase === 'rhythm') {
      clearTimeout(timerRef.current);
      const nextHits = hits + (pattern[step] === padId ? 1 : 0);
      const nextMisses = misses + (pattern[step] === padId ? 0 : 1);
      setHits(nextHits);
      setMisses(nextMisses);
      setFlashPad(padId);
      setMessage(pattern[step] === padId ? 'Отлично! Попала в ноту ♫' : 'Мимо! Слушай следующий такт.');
      if (step >= pattern.length - 1) finishRun(nextHits, pattern.length);
      else setStep((value) => value + 1);
      return;
    }

    const isCorrect = pattern[step] === padId;
    if (!isCorrect) {
      setMisses((value) => value + 1);
      finishRun(hits, pattern.length);
      return;
    }
    const nextHits = hits + 1;
    setHits(nextHits);
    setFlashPad(padId);
    setMessage('Верно! Запомнила ноту.');
    if (step >= pattern.length - 1) finishRun(nextHits, pattern.length);
    else setStep((value) => value + 1);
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
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>Попадай по нужному инструменту в такт. 8 раундов.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>НАГРАДА: ДО 20 XP И 12 МОНЕТ</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('chord')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#DFEBDD', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>🎼</Text><Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>CHORDS</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Собери аккорд</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>Запоминай набор инструментов и собирай аккорд из пяти раундов.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>НАГРАДА: ДО 20 XP И 12 МОНЕТ</Text>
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
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>Запомни цепочку нот и повтори её без ошибок.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>НАГРАДА: ДО 20 XP И 12 МОНЕТ</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>

            <Pressable onPress={() => startGame('gauntlet')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: '#FFF9EF', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 4 }}>
              <View style={{ width: 62, height: 62, backgroundColor: '#F5E2C9', borderWidth: 2, borderColor: '#77536A', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30 }}>⚡</Text><Text style={{ fontSize: 7, fontWeight: '900', color: COLORS.plum }}>RUSH</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Скоростной раунд</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>12 быстрых нот подряд. Проверь реакцию и не сбейся.</Text>
                <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', marginTop: 7 }}>НАГРАДА: ДО 20 XP И 12 МОНЕТ</Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.plum} />
            </Pressable>
          </View>

          <PixelPanel padding={11}>
            <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 11 }}>Рекорд клуба</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1, backgroundColor: '#F5E9E6', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Ритм-репетиция</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'rhythm')}/8</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EBE8F2', padding: 9, borderWidth: 1, borderColor: COLORS.line }}>
                <Text style={{ color: COLORS.muted, fontSize: 9 }}>Музыкальная память</Text>
                <Text style={{ color: COLORS.plum, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{bestScore(arcadeSessions, 'memory')}/5</Text>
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
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <Pill label={`+${result.reward.xp} XP`} color="#E0F0DE" textColor="#426D4B" />
              <Pill label={`+${result.reward.coins} МОНЕТ`} color="#F8E9C8" textColor="#8A642A" />
            </View>
          ) : <Text style={{ color: '#E4D5E4', fontSize: 9, textAlign: 'center' }}>{busy ? 'Сохраняем результат...' : 'Награда будет показана после сохранения.'}</Text>}
          {result?.reward && !result.reward.rewarded ? <Text style={{ color: '#E4D5E4', fontSize: 9, textAlign: 'center' }}>Сегодня лимит наград уже использован. Играть всё равно можно!</Text> : null}
          {result?.reward?.newlyUnlockedMembers?.length || result?.questReward?.newlyUnlockedMembers?.length ? <Text style={{ color: '#F5DDE5', fontSize: 10, fontWeight: '900' }}>Новый персонаж присоединился к клубу!</Text> : null}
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
          <GameButton title="ЕЩЁ РАЗ" icon="↻" variant="soft" style={{ width: '100%', marginTop: 6 }} onPress={() => startGame(game)} />
          <GameButton title="В АРКАДУ" variant="ghost" style={{ width: '100%' }} onPress={backToMenu} />
        </PixelPanel>
      ) : (
        <>
          <PixelPanel dark style={{ alignItems: 'center', padding: 14, gap: 8 }}>
            <Text style={{ color: '#F6DDE3', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>{game === 'memory' ? 'MUSIC MEMORY' : game === 'chord' ? 'CHORD BUILDER' : game === 'gauntlet' ? 'SPEED RUSH' : 'RHYTHM PRACTICE'}</Text>
            <Text style={{ color: '#FFF8EE', fontSize: 19, fontWeight: '900' }}>{game === 'memory' ? `НОТА ${step + 1} / ${pattern.length}` : game === 'chord' ? `АККОРД ${step + 1} / ${pattern.length}` : game === 'gauntlet' ? `РАУНД ${step + 1} / ${pattern.length}` : `ТАКТ ${step + 1} / ${pattern.length}`}</Text>
            <View style={{ width: '100%' }}><ProgressBar value={(step / Math.max(1, pattern.length)) * 100} color={COLORS.gold} track="#66566A" height={9} /></View>
            <Text style={{ color: '#E6D9E9', fontSize: 10, textAlign: 'center' }}>{message}</Text>
            <View style={{ minHeight: 82, alignItems: 'center', justifyContent: 'center' }}>
              {phase === 'chord' ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>{chord.map((id) => <Text key={id} style={{ fontSize: 38 }}>{PADS[id].symbol}</Text>)}</View>
              ) : phase === 'showing' ? (
                <Text style={{ fontSize: 52 }}>{PADS[flashPad ?? pattern[step]]?.symbol || '♫'}</Text>
              ) : phase === 'rhythm' ? (
                <View style={{ alignItems: 'center', gap: 3 }}>
                  <Text style={{ color: '#F7E4B8', fontSize: 34 }}>{PADS[pattern[step]]?.symbol || '♫'}</Text>
                  <Text style={{ color: '#E6D9E9', fontSize: 9, fontWeight: '900' }}>НАЖМИ ЭТОТ ИНСТРУМЕНТ</Text>
                </View>
              ) : (
                <Text style={{ color: '#FFF8EE', fontSize: 36 }}>♫ ? ♫</Text>
              )}
            </View>
            <Text style={{ color: '#E6D9E9', fontSize: 9 }}>Верно: {hits} · Пропуски: {misses}</Text>
          </PixelPanel>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
            {PADS.map((pad) => {
              const highlighted = flashPad === pad.id && phase === 'showing';
              const enabled = phase === 'rhythm' || phase === 'memory-input' || phase === 'chord';
              return (
                <Pressable key={pad.id} disabled={!enabled} onPress={() => tapPad(pad.id)} style={{ width: '48%', minHeight: 112, flexGrow: 1, backgroundColor: highlighted ? '#FFF4C9' : pad.color, borderWidth: 3, borderColor: highlighted ? '#A77532' : COLORS.plumDark, borderRadius: 4, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.8 }}>
                  <Text style={{ fontSize: 34 }}>{chordSelection.includes(pad.id) ? '✓' : pad.symbol}</Text>
                  <Text style={{ color: COLORS.plum, fontSize: 10, fontWeight: '900', marginTop: 7 }}>{pad.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <GameButton title="ВЫЙТИ ИЗ ИГРЫ" variant="ghost" onPress={backToMenu} />
        </>
      )}
    </Screen>
  );
}

function bestScore(sessions, gameCode) {
  return sessions.filter((session) => session.game_code === gameCode).reduce((best, session) => Math.max(best, session.score || 0), 0);
}
