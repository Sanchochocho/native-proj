import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon, { IconText } from '../components/Icon';
import { showDialog, showError } from '../components/GameDialog';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import { HeroPanel, IconTile, LOOK, PageHeader, Tag } from '../components/ClubUi';
import { Card, cardStyle, EmptyState, GameButton, Pill, ProgressBar, Screen, SectionTitle, useUiSound } from '../components/ui';
import { COLORS, MEMBERS, MOOD_GAMES, MOOD_GAMES_PER_DAY } from '../utils/constants';
import { useGameStore } from '../store/gameStore';

const SYMBOLS = ['guitar', 'note', 'clover', 'bow', 'moon', 'gem', 'headphones', 'blossom', 'score', 'cupcake', 'star', 'keys'];
const DISTRACTORS = ['note', 'bow', 'clover', 'guitar', 'moon', 'gem', 'headphones', 'blossom', 'score', 'cupcake', 'keys'];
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
    tiles[correctIndex] = 'star';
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
    return { prompt: 'Сколько здесь таких значков?', target, tiles, choices, correctIndex: choices.indexOf(amount) };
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

// Square or word the player taps during a game.
const tile = (pressed, style) => ({ alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: '#F4EBF6', transform: [{ scale: pressed ? 0.95 : 1 }], ...style });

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
      showError('Не удалось сохранить игру', error);
    }
  };

  const startGame = (id) => {
    if (!care || care.mood >= 100) {
      showDialog({ memberId: member.id, title: 'Настроение уже отличное', message: 'Сыграй, когда настроение участницы немного снизится.' });
      return;
    }
    if (playsLeft <= 0) {
      showDialog({ icon: 'moon', title: 'На сегодня всё', message: 'Три игры для настроения уже сыграны. Загляни завтра!' });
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
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / MOOD" title={`Игры · ${member.shortName}`} subtitle="Поднимают настроение, но не дают монеты." onBack={() => navigation.goBack()} right={<Tag icon="gamepad" label={`${playsLeft}/${MOOD_GAMES_PER_DAY}`} />} />

      <HeroPanel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <PixelCharacter memberId={member.id} state={phase === 'result' ? 'happy' : 'idle'} size={84} reduceMotion={settings.reducedAnimations} />
          <View style={{ flex: 1, gap: 7 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: LOOK.cream, fontSize: 15, fontWeight: '900' }}>Настроение</Text>
              <Text style={{ color: LOOK.gold, fontSize: 15, fontWeight: '900' }}>{care?.mood || 0}%</Text>
            </View>
            <ProgressBar value={care?.mood || 0} color={COLORS.rose} track={LOOK.darkDeep} border="#1E1626" />
            <Text style={{ color: LOOK.soft, fontSize: 12, lineHeight: 17 }}>{`Осталось игр сегодня: ${playsLeft}`}</Text>
          </View>
        </View>
      </HeroPanel>

      {!isUnlocked ? (
        <EmptyState icon="lock" title="Эта участница ещё не в клубе" description="Её можно найти в Радио клуба." />
      ) : phase === 'menu' ? (
        <>
          <SectionTitle title="Выбери мини-игру" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
            {MOOD_GAMES.map((entry) => {
              const closed = busy || playsLeft <= 0 || (care?.mood || 0) >= 100;
              return (
                <Pressable key={entry.id} testID={`mood-${entry.id}`} accessibilityRole="button" disabled={closed} onPress={() => startGame(entry.id)} style={({ pressed }) => ({ ...cardStyle(pressed), width: '48.3%', minHeight: 148, padding: 12, gap: 6, opacity: closed ? 0.55 : 1 })}>
                  <IconTile icon={entry.icon} color="#EBDDF3" />
                  <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>{entry.title}</Text>
                  <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 16 }}>{entry.description}</Text>
                </Pressable>
              );
            })}
          </View>
          {care?.mood >= 100 ? <Card><Text style={{ color: COLORS.plum, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>Настроение на максимуме! Приходи снова, когда она соскучится по играм.</Text></Card> : playsLeft <= 0 ? <Card><Text style={{ color: COLORS.plum, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>Все три игры на сегодня пройдены. Настроение понемногу снижается со временем — загляни завтра.</Text></Card> : null}
        </>
      ) : phase === 'playing' || phase === 'saving' ? (
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <IconText icon={game?.icon} size={19} style={{ color: COLORS.plum, fontSize: 13, fontWeight: '900' }}>{game?.title}</IconText>
          <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>{gameId === 'pairs' ? `Попытка ${pairMoves}/6` : gameId === 'phrase' ? `Слово ${Math.min(phraseProgress + 1, roundData?.words?.length || 4)}/${roundData?.words?.length || 4}` : `Раунд ${round + 1}/5`}</Text>
          <ProgressBar value={progressValue} color={COLORS.gold} />
          <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' }}>{message}</Text>

          {gameId === 'star' || gameId === 'odd' ? (
            <>
              <Text style={{ color: COLORS.plum, fontSize: 15, fontWeight: '900' }}>{roundData?.prompt}</Text>
              <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>
                {roundData?.tiles.map((symbol, index) => <Pressable key={index} onPress={() => selectChoice(index)} style={({ pressed }) => tile(pressed, { width: '30%', aspectRatio: 1 })}><Icon name={symbol} size={40} /></Pressable>)}
              </View>
            </>
          ) : null}

          {gameId === 'count' ? (
            <>
              <IconText icon={roundData?.target} after size={26} gap={8} style={{ color: COLORS.plum, fontSize: 15, fontWeight: '900' }}>{roundData?.prompt}</IconText>
              <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>
                {roundData?.tiles.map((symbol, index) => <View key={index} style={{ width: '22%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4EBF6', borderWidth: 1.5, borderRadius: 10, borderColor: '#CDB9C6' }}><Icon name={symbol} size={32} /></View>)}
              </View>
              <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'center', gap: 7 }}>
                {roundData?.choices.map((choice, index) => <Pressable key={`${choice}-${index}`} onPress={() => selectChoice(index)} style={({ pressed }) => tile(pressed, { minWidth: 56, minHeight: 48, backgroundColor: '#FBE9BF' })}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 15 }}>{choice}</Text></Pressable>)}
              </View>
            </>
          ) : null}

          {gameId === 'quiz' ? (
            <View style={{ width: '100%', gap: 8 }}>
              <Text style={{ color: COLORS.plum, fontSize: 15, fontWeight: '900', textAlign: 'center' }}>{roundData?.prompt}</Text>
              {roundData?.choices.map((choice, index) => <Pressable key={choice} onPress={() => selectChoice(index)} style={({ pressed }) => tile(pressed, { minHeight: 48, paddingHorizontal: 12 })}><Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '800', textAlign: 'center' }}>{choice}</Text></Pressable>)}
            </View>
          ) : null}

          {gameId === 'pairs' ? (
            <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              {roundData?.tiles.map((symbol, index) => {
                const visible = revealed.includes(index) || matched.includes(index);
                return <Pressable key={index} disabled={visible || revealed.length >= 2 || phase === 'saving'} onPress={() => selectPairCard(index)} style={({ pressed }) => tile(pressed, { width: '30%', aspectRatio: 1, backgroundColor: matched.includes(index) ? '#DDF0E1' : visible ? '#FBE9BF' : '#EBDDF3' })}><Icon name={visible ? symbol : 'notes'} size={42} style={{ opacity: visible ? 1 : 0.55 }} /></Pressable>;
              })}
            </View>
          ) : null}

          {gameId === 'phrase' ? (
            <View style={{ width: '100%', gap: 10, alignItems: 'center' }}>
              <View style={{ minHeight: 45, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
                {roundData?.words.map((word, index) => <Pill key={`${word}-${index}`} label={index < phraseProgress ? word : '···'} color={index < phraseProgress ? '#DDF0E1' : '#EBDDF3'} textColor={index < phraseProgress ? '#2F6340' : '#6A4A86'} />)}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>
                {roundData?.tiles.map((word, index) => <Pressable key={`${word}-${index}`} disabled={phraseWordsUsed.includes(index) || phase === 'saving'} onPress={() => selectPhraseWord(word, index)} style={({ pressed }) => tile(pressed, { minHeight: 46, paddingHorizontal: 13, backgroundColor: phraseWordsUsed.includes(index) ? '#EFE7E4' : '#FBE0E6', opacity: phraseWordsUsed.includes(index) ? 0.5 : 1 })}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 14 }}>{word}</Text></Pressable>)}
              </View>
            </View>
          ) : null}

          <Text style={{ color: COLORS.muted, fontSize: 13 }}>Очки: {score} · Ошибки: {misses}{gameId === 'phrase' ? '/3' : ''}</Text>
          {phase === 'saving' ? <Text style={{ color: COLORS.plum, fontSize: 13, fontWeight: '900' }}>Сохраняем настроение…</Text> : <GameButton title="Выйти из игры" variant="quiet" style={{ alignSelf: 'stretch' }} onPress={leaveGame} />}
        </Card>
      ) : (
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Icon name={game?.icon || 'party'} size={52} />
          <Text style={{ color: COLORS.ink, fontSize: 22, fontWeight: '900' }}>{result?.score}/{result?.maxScore}</Text>
          <Text style={{ color: COLORS.muted, fontSize: 14, textAlign: 'center' }}>Настроение {result?.reward?.moodGain > 0 ? `выросло на ${result.reward.moodGain}%` : 'уже на максимуме'}.</Text>
          <ProgressBar value={result?.reward?.mood || care?.mood || 0} color={COLORS.rose} />
          <Pill label={`Настроение · ${result?.reward?.mood || care?.mood || 0}%`} color="#FBE0E6" textColor="#93375A" style={{ alignSelf: 'center' }} />
          <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' }}>За одну игру можно получить до +25% настроения. Осталось игр сегодня: {playsLeft}.</Text>
          {playsLeft > 0 && (care?.mood || 0) < 100 ? <GameButton title="Выбрать ещё игру" style={{ alignSelf: 'stretch' }} onPress={leaveGame} /> : null}
          <GameButton title="Вернуться в клуб" variant="quiet" style={{ alignSelf: 'stretch' }} onPress={() => navigation.goBack()} />
        </Card>
      )}
    </Screen>
  );
}
