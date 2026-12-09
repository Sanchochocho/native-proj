import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import { Card, GameButton, Pill, ProgressBar, Screen, useUiSound } from '../components/ui';
import { COLORS, MEMBERS, MOOD_GAMES, MOOD_GAMES_PER_DAY } from '../utils/constants';
import { useGameStore } from '../store/gameStore';

const SYMBOLS = ['🎸', '🎵', '🍀', '🎀', '🌙', '💎', '🎧', '🌸', '🎼', '🧁', '⭐', '🎹'];
const DISTRACTORS = ['🎵', '🎀', '🍀', '🎸', '🌙', '💎', '🎧', '🌸', '🎼', '🧁', '🎹'];
const PHRASES = [
  ['музыка', 'делает', 'нас', 'счастливее'],
  ['вместе', 'мы', 'сильнее'],
  ['пусть', 'сегодня', 'будет', 'добрым'],
  ['друзья', 'делят', 'радость', 'пополам'],
];
const QUIZ_QUESTIONS = [
  { question: 'На чём играет Юи?', choices: ['Гитара', 'Бас-гитара', 'Барабаны', 'Клавиши'], answer: 'Гитара' },
  { question: 'Какой инструмент у Мио?', choices: ['Барабаны', 'Бас-гитара', 'Клавиши', 'Гитара'], answer: 'Бас-гитара' },
  { question: 'Кто играет на барабанах?', choices: ['Цумуги', 'Адзуса', 'Рицу', 'Юи'], answer: 'Рицу' },
  { question: 'Кто играет на клавишных?', choices: ['Мио', 'Цумуги', 'Рицу', 'Адзуса'], answer: 'Цумуги' },
  { question: 'Какой инструмент у Адзусы?', choices: ['Гитара', 'Барабаны', 'Бас-гитара', 'Клавиши'], answer: 'Гитара' },
  { question: 'Кто играет на бас-гитаре?', choices: ['Юи', 'Мио', 'Цумуги', 'Рицу'], answer: 'Мио' },
];

function shuffle(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function makeQuizRound(source) {
  const question = source || QUIZ_QUESTIONS[Math.floor(Math.random() * QUIZ_QUESTIONS.length)];
  const choices = shuffle(question.choices);
  return { prompt: question.question, choices, correctIndex: choices.indexOf(question.answer) };
}

function makeRound(gameId) {
  if (gameId === 'star') {
    const correctIndex = Math.floor(Math.random() * 9);
    const tiles = Array.from({ length: 9 }, () => DISTRACTORS[Math.floor(Math.random() * DISTRACTORS.length)]);
    tiles[correctIndex] = '⭐';
    return { prompt: 'Найди звёздочку', tiles, correctIndex };
  }
  if (gameId === 'odd') {
    const main = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
    const odd = SYMBOLS.filter((symbol) => symbol !== main)[Math.floor(Math.random() * (SYMBOLS.length - 1))];
    const correctIndex = Math.floor(Math.random() * 9);
    const tiles = Array.from({ length: 9 }, () => main);
    tiles[correctIndex] = odd;
    return { prompt: 'Найди один отличающийся значок', tiles, correctIndex };
  }
  if (gameId === 'count') {
    const target = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
    const amount = 2 + Math.floor(Math.random() * 5);
    const tiles = shuffle([
      ...Array.from({ length: amount }, () => target),
      ...Array.from({ length: 16 - amount }, () => SYMBOLS.filter((symbol) => symbol !== target)[Math.floor(Math.random() * (SYMBOLS.length - 1))]),
    ]);
    const choices = [...new Set([amount - 1, amount, amount + 1, amount + 2])].slice(0, 4);
    return { prompt: `Сколько символов ${target}?`, tiles, choices, correctIndex: choices.indexOf(amount) };
  }
  if (gameId === 'quiz') {
    return makeQuizRound();
  }
  if (gameId === 'phrase') {
    const words = PHRASES[Math.floor(Math.random() * PHRASES.length)];
    return { prompt: 'Собери доброе послание по порядку', words, tiles: shuffle(words) };
  }
  const pairSymbols = shuffle(SYMBOLS).slice(0, 3);
  return { prompt: 'Открой три пары открыток', tiles: shuffle([...pairSymbols, ...pairSymbols]) };
}

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function MoodGamesScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const memberId = route.params?.memberId;
  const member = MEMBERS.find((entry) => entry.id === memberId) || MEMBERS[0];
  const members = useGameStore((state) => state.members);
  const careStates = useGameStore((state) => state.care);
  const settings = useGameStore((state) => state.settings);
  const busy = useGameStore((state) => state.busy);
  const finishMoodGame = useGameStore((state) => state.finishMoodGame);
  const refreshCare = useGameStore((state) => state.refreshCare);
  const playSound = useUiSound();
  const memberData = members.find((entry) => entry.id === member.id);
  const care = careStates.find((entry) => entry.member_id === member.id);
  const playedToday = care?.mood_games_date === todayKey() ? care.mood_games_played : 0;
  const playsLeft = Math.max(0, MOOD_GAMES_PER_DAY - playedToday);
  const isUnlocked = memberData?.is_unlocked === 1 || memberData?.is_unlocked === true;

  const [phase, setPhase] = useState('menu');
  const [gameId, setGameId] = useState(null);
  const [round, setRound] = useState(0);
  const [quizRounds, setQuizRounds] = useState([]);
  const [score, setScore] = useState(0);
  const [roundData, setRoundData] = useState(null);
  const [message, setMessage] = useState('Выбери короткую игру, чтобы поднять настроение.');
  const [misses, setMisses] = useState(0);
  const [revealed, setRevealed] = useState([]);
  const [matched, setMatched] = useState([]);
  const [pairMoves, setPairMoves] = useState(0);
  const [phraseProgress, setPhraseProgress] = useState(0);
  const [phraseWordsUsed, setPhraseWordsUsed] = useState([]);
  const [result, setResult] = useState(null);
  const finishedRef = useRef(false);
  const timerRef = useRef(null);

  useFocusEffect(useCallback(() => {
    refreshCare().catch(() => {});
  }, [refreshCare]));

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const finishRun = async (finalScore, maxScore) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimeout(timerRef.current);
    setPhase('saving');
    try {
      const reward = await finishMoodGame(member.id, gameId, finalScore, maxScore);
      setResult({ score: finalScore, maxScore, reward });
      setPhase('result');
      playSound(reward.moodGain > 0 ? 'success' : 'click');
    } catch (error) {
      finishedRef.current = false;
      setPhase('menu');
      Alert.alert('Не удалось сохранить игру', error.message || 'Попробуй ещё раз.');
    }
  };

  const startGame = (id) => {
    if (!care || care.mood >= 100) {
      Alert.alert('Настроение уже отличное', 'Сыграй, когда настроение участницы немного снизится.');
      return;
    }
    if (playsLeft <= 0) {
      Alert.alert('Лимит на сегодня', 'Три игры для настроения уже сыграны. Загляни завтра!');
      return;
    }
    clearTimeout(timerRef.current);
    finishedRef.current = false;
    setGameId(id);
    setRound(0);
    setScore(0);
    setMisses(0);
    setRevealed([]);
    setMatched([]);
    setPairMoves(0);
    setPhraseProgress(0);
    setPhraseWordsUsed([]);
    setResult(null);
    const rounds = id === 'quiz' ? shuffle(QUIZ_QUESTIONS).slice(0, 5).map((question) => makeQuizRound(question)) : [];
    setQuizRounds(rounds);
    setRoundData(id === 'quiz' ? rounds[0] : makeRound(id));
    setMessage('Не торопись: время не ограничено, важна точность.');
    setPhase('playing');
  };

  const nextChoiceRound = (nextScore) => {
    if (round >= 4) {
      finishRun(nextScore, 5);
      return;
    }
    setScore(nextScore);
    setRound(round + 1);
    setRoundData(gameId === 'quiz' ? quizRounds[round + 1] : makeRound(gameId));
    setMessage('Хорошо! Следующий раунд.');
    playSound('click');
  };

  const selectChoice = (choiceIndex) => {
    if (phase !== 'playing' || !roundData || ['pairs', 'phrase'].includes(gameId)) return;
    const correct = choiceIndex === roundData.correctIndex;
    if (!correct) setMisses((value) => value + 1);
    setMessage(correct ? 'Точно! Молодец.' : 'Почти. Попробуем следующий раунд.');
    nextChoiceRound(score + (correct ? 1 : 0));
  };

  const selectPairCard = (index) => {
    if (phase !== 'playing' || gameId !== 'pairs' || revealed.length >= 2 || revealed.includes(index) || matched.includes(index)) return;
    const selection = [...revealed, index];
    setRevealed(selection);
    if (selection.length < 2) return;

    const nextMoves = pairMoves + 1;
    const isPair = roundData.tiles[selection[0]] === roundData.tiles[selection[1]];
    const nextScore = score + (isPair ? 1 : 0);
    const nextMatched = isPair ? [...matched, ...selection] : matched;
    setPairMoves(nextMoves);
    if (isPair) {
      setScore(nextScore);
      setMatched(nextMatched);
      setMessage('Нашла пару!');
    } else {
      setMisses((value) => value + 1);
      setMessage('Не совпали — запоминай, где лежат карточки.');
    }

    timerRef.current = setTimeout(() => {
      setRevealed([]);
      if (nextScore >= 3 || nextMoves >= 6) finishRun(nextScore, 3);
    }, isPair ? 450 : 650);
  };

  const selectPhraseWord = (word, index) => {
    if (phase !== 'playing' || gameId !== 'phrase' || phraseWordsUsed.includes(index)) return;
    const correct = word === roundData.words[phraseProgress];
    if (!correct) {
      const nextMisses = misses + 1;
      setMisses(nextMisses);
      setMessage('Слова перепутались. Попробуй ещё раз.');
      if (nextMisses >= 3) finishRun(phraseProgress, roundData.words.length);
      return;
    }

    const nextProgress = phraseProgress + 1;
    setPhraseProgress(nextProgress);
    setPhraseWordsUsed([...phraseWordsUsed, index]);
    setScore(nextProgress);
    setMessage('Верно! Продолжай фразу.');
    playSound('click');
    if (nextProgress >= roundData.words.length) finishRun(nextProgress, roundData.words.length);
  };

  const leaveGame = () => {
    clearTimeout(timerRef.current);
    setPhase('menu');
    setGameId(null);
    setResult(null);
  };

  const game = MOOD_GAMES.find((entry) => entry.id === gameId);
  const progressValue = gameId === 'pairs'
    ? Math.max((pairMoves / 6) * 100, (score / 3) * 100)
    : gameId === 'phrase'
      ? ((phraseProgress / Math.max(1, roundData?.words?.length || 4)) * 100)
      : (round / 5) * 100;

  return (
    <Screen contentStyle={{ gap: 12 }}>
      <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Text style={{ color: COLORS.plum, fontSize: 13, fontWeight: '900' }}>‹ Назад в клуб</Text>
      </Pressable>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <PixelCharacter memberId={member.id} state={phase === 'result' ? 'happy' : 'idle'} size={64} reduceMotion={settings.reducedAnimations} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: COLORS.ink, fontSize: 15, fontWeight: '900' }}>Игры для {member.shortName}</Text>
          <Text style={{ color: COLORS.muted, fontSize: 10 }}>Короткие игры поднимают настроение, но не дают монеты.</Text>
          <ProgressBar value={care?.mood || 0} color={COLORS.rose} height={8} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900' }}>Настроение: {care?.mood || 0}%</Text>
            <Pill label={`${playsLeft}/${MOOD_GAMES_PER_DAY} ИГР`} color={COLORS.goldLight} textColor="#8C682F" />
          </View>
        </View>
      </Card>

      {!isUnlocked ? (
        <Card><Text style={{ color: COLORS.ink, fontWeight: '900' }}>Эта участница ещё не в клубе.</Text></Card>
      ) : phase === 'menu' ? (
        <>
          <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>Выбери мини-игру</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
            {MOOD_GAMES.map((entry) => (
              <Pressable key={entry.id} disabled={busy || playsLeft <= 0 || (care?.mood || 0) >= 100} onPress={() => startGame(entry.id)} style={{ width: '48.5%', opacity: busy || playsLeft <= 0 || (care?.mood || 0) >= 100 ? 0.55 : 1 }}>
                <Card style={{ minHeight: 128, gap: 6 }} padding={11}>
                  <Text style={{ fontSize: 26 }}>{entry.icon}</Text>
                  <Text style={{ color: COLORS.ink, fontSize: 11, fontWeight: '900' }}>{entry.title}</Text>
                  <Text style={{ color: COLORS.muted, fontSize: 9, lineHeight: 13 }}>{entry.description}</Text>
                </Card>
              </Pressable>
            ))}
          </View>
          {care?.mood >= 100 ? <Card><Text style={{ color: COLORS.plum, fontSize: 11, textAlign: 'center' }}>Настроение на максимуме! Приходи снова, когда она соскучится по играм.</Text></Card> : playsLeft <= 0 ? <Card><Text style={{ color: COLORS.plum, fontSize: 11, textAlign: 'center' }}>Все три игры на сегодня пройдены. Настроение понемногу снижается со временем — загляни завтра.</Text></Card> : null}
        </>
      ) : phase === 'playing' || phase === 'saving' ? (
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 }}>{game?.title?.toUpperCase()}</Text>
          <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>{gameId === 'pairs' ? `ПОПЫТКА ${pairMoves}/6` : gameId === 'phrase' ? `СЛОВО ${Math.min(phraseProgress + 1, roundData?.words?.length || 4)}/${roundData?.words?.length || 4}` : `РАУНД ${round + 1}/5`}</Text>
          <ProgressBar value={progressValue} color={COLORS.gold} height={9} />
          <Text style={{ color: COLORS.muted, fontSize: 10, textAlign: 'center' }}>{message}</Text>

          {gameId === 'star' || gameId === 'odd' ? (
            <>
              <Text style={{ color: COLORS.plum, fontSize: 12, fontWeight: '900' }}>{roundData?.prompt}</Text>
              <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>
                {roundData?.tiles.map((symbol, index) => <Pressable key={index} onPress={() => selectChoice(index)} style={{ width: '30%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2E8F2', borderWidth: 2, borderColor: COLORS.plumDark }}><Text style={{ fontSize: 26 }}>{symbol}</Text></Pressable>)}
              </View>
            </>
          ) : null}

          {gameId === 'count' ? (
            <>
              <Text style={{ color: COLORS.plum, fontSize: 12, fontWeight: '900', textAlign: 'center' }}>{roundData?.prompt}</Text>
              <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>
                {roundData?.tiles.map((symbol, index) => <View key={index} style={{ width: '22%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2E8F2', borderWidth: 1, borderColor: COLORS.line }}><Text style={{ fontSize: 21 }}>{symbol}</Text></View>)}
              </View>
              <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'center', gap: 7 }}>
                {roundData?.choices.map((choice, index) => <Pressable key={`${choice}-${index}`} onPress={() => selectChoice(index)} style={{ minWidth: 52, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.goldLight, borderWidth: 2, borderColor: '#A77C40' }}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 15 }}>{choice}</Text></Pressable>)}
              </View>
            </>
          ) : null}

          {gameId === 'quiz' ? (
            <View style={{ width: '100%', gap: 8 }}>
              <Text style={{ color: COLORS.plum, fontSize: 13, fontWeight: '900', textAlign: 'center' }}>{roundData?.prompt}</Text>
              {roundData?.choices.map((choice, index) => <Pressable key={choice} onPress={() => selectChoice(index)} style={{ padding: 11, backgroundColor: '#F2E8F2', borderWidth: 1, borderColor: COLORS.plum }}><Text style={{ color: COLORS.ink, fontSize: 11, fontWeight: '800', textAlign: 'center' }}>{choice}</Text></Pressable>)}
            </View>
          ) : null}

          {gameId === 'pairs' ? (
            <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              {roundData?.tiles.map((symbol, index) => {
                const visible = revealed.includes(index) || matched.includes(index);
                return <Pressable key={index} disabled={visible || revealed.length >= 2 || phase === 'saving'} onPress={() => selectPairCard(index)} style={{ width: '29%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: matched.includes(index) ? COLORS.mintLight : visible ? COLORS.goldLight : COLORS.lavenderLight, borderWidth: 2, borderColor: COLORS.plumDark }}><Text style={{ fontSize: 27 }}>{visible ? symbol : '♫'}</Text></Pressable>;
              })}
            </View>
          ) : null}

          {gameId === 'phrase' ? (
            <View style={{ width: '100%', gap: 10, alignItems: 'center' }}>
              <View style={{ minHeight: 45, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
                {roundData?.words.map((word, index) => <Pill key={`${word}-${index}`} label={index < phraseProgress ? word : '···'} color={index < phraseProgress ? COLORS.mintLight : '#EEE8F6'} />)}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>
                {roundData?.tiles.map((word, index) => <Pressable key={`${word}-${index}`} disabled={phraseWordsUsed.includes(index) || phase === 'saving'} onPress={() => selectPhraseWord(word, index)} style={{ paddingHorizontal: 12, paddingVertical: 10, backgroundColor: phraseWordsUsed.includes(index) ? '#E5DFDB' : COLORS.roseLight, borderWidth: 1, borderColor: COLORS.plum }}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 11 }}>{word}</Text></Pressable>)}
              </View>
              <Text style={{ color: COLORS.muted, fontSize: 9 }}>Ошибки: {misses}/3</Text>
            </View>
          ) : null}

          <Text style={{ color: COLORS.muted, fontSize: 9 }}>Очки: {score} · Ошибки: {misses}</Text>
          {phase === 'saving' ? <Text style={{ color: COLORS.plum, fontSize: 10, fontWeight: '900' }}>Сохраняем настроение…</Text> : <GameButton title="ВЫЙТИ ИЗ ИГРЫ" variant="ghost" compact onPress={leaveGame} />}
        </Card>
      ) : (
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 38 }}>{game?.icon || '🎉'}</Text>
          <Text style={{ color: COLORS.ink, fontSize: 22, fontWeight: '900' }}>{result?.score}/{result?.maxScore}</Text>
          <Text style={{ color: COLORS.muted, fontSize: 11, textAlign: 'center' }}>Настроение {result?.reward?.moodGain > 0 ? `выросло на ${result.reward.moodGain}%` : 'уже на максимуме'}.</Text>
          <ProgressBar value={result?.reward?.mood || care?.mood || 0} color={COLORS.rose} height={10} />
          <Pill label={`НАСТРОЕНИЕ · ${result?.reward?.mood || care?.mood || 0}%`} color={COLORS.roseLight} textColor={COLORS.plum} />
          <Text style={{ color: COLORS.muted, fontSize: 9, textAlign: 'center' }}>За одну игру можно получить до +25% настроения. Осталось игр сегодня: {playsLeft}.</Text>
          {playsLeft > 0 && (care?.mood || 0) < 100 ? <GameButton title="ВЫБРАТЬ ЕЩЁ ИГРУ" variant="soft" onPress={leaveGame} /> : null}
          <GameButton title="ВЕРНУТЬСЯ В КЛУБ" variant="ghost" onPress={() => navigation.goBack()} />
        </Card>
      )}
    </Screen>
  );
}
