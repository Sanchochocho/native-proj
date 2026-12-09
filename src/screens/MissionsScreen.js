import React, { useMemo, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { Alert, Text, View } from 'react-native';
import QuestCard from '../components/QuestCard';
import { Card, EmptyState, GameButton, Pill, Screen, SectionTitle, useUiSound } from '../components/ui';
import { COLORS, DAILY_QUEST_COUNT } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getLocalDate, getDateLabel } from '../utils/date';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'active', label: 'Активные' },
  { id: 'completed', label: 'Выполненные' },
];

export default function MissionsScreen() {
  const navigation = useNavigation();
  const quests = useGameStore((s) => s.quests);
  const members = useGameStore((s) => s.members);
  const busy = useGameStore((s) => s.busy);
  const finishQuest = useGameStore((s) => s.finishQuest);
  const focusSessions = useGameStore((s) => s.focusSessions);
  const startQuestFocus = useGameStore((s) => s.startQuestFocus);
  const recordFocusSecond = useGameStore((s) => s.recordFocusSecond);
  const cancelQuestFocus = useGameStore((s) => s.cancelQuestFocus);
  const activity = useGameStore((s) => s.activity);
  const playSound = useUiSound();
  const [filter, setFilter] = useState('all');
  const today = getLocalDate();
  const completedToday = activity.find((a) => a.local_date === today)?.completed_count || 0;
  const todaysQuests = quests.filter((q) => q.local_date === today && q.quest_type === 'daily');
  const visibleQuests = useMemo(() => {
    if (filter === 'active') return quests.filter((q) => q.status === 'active');
    if (filter === 'completed') return quests.filter((q) => q.status === 'completed');
    return quests.filter((q) => q.status !== 'cancelled');
  }, [quests, filter]);

  const handleComplete = async (quest) => {
    try {
      const result = await finishQuest(quest.id);
      playSound('success');
      Alert.alert(result.levelUp ? 'Новый уровень клуба! ✨' : 'Отличная работа! 🎵', `+${result.xp} XP\n+${result.coins} Club Coins\n+${result.bond} Bond Points для ${members.find((m) => m.id === result.memberId)?.shortName || 'участницы'}${result.newlyUnlocked?.length ? '\n\nОткрыты новые достижения!' : ''}`);
    } catch (e) { Alert.alert('Не удалось завершить задание', e.message || 'Попробуй ещё раз.'); }
  };

  const openMusicMission = (quest) => navigation.navigate('Arcade', { questId: quest.id });

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={{ color: COLORS.muted, fontSize: 11, textTransform: 'capitalize' }}>{getDateLabel()}</Text>
          <Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Миссии клуба</Text>
        </View>
        <Pill label={`${completedToday} сегодня`} color={COLORS.mintLight} textColor="#557B60" />
      </View>

      <Card padding={13}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View style={{ width: 44, height: 44, backgroundColor: COLORS.goldLight, borderRadius: 14, justifyContent: 'center', alignItems: 'center' }}><Text style={{ fontSize: 22 }}>🎯</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 13 }}>Твой ритм сегодня</Text>
            <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>{todaysQuests.filter((q) => q.status === 'completed').length} из {todaysQuests.length} ежедневных заданий выполнено</Text>
          </View>
        </View>
        <View style={{ marginTop: 11 }}><View style={{ height: 8, borderRadius: 99, backgroundColor: '#F0E4DC', overflow: 'hidden' }}><View style={{ height: '100%', width: `${todaysQuests.length ? (todaysQuests.filter((q) => q.status === 'completed').length / todaysQuests.length) * 100 : 100}%`, backgroundColor: COLORS.mint, borderRadius: 99 }} /></View></View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 7 }}>
        {FILTERS.map((item) => <View key={item.id} style={{ flex: 1 }}><GameButton title={item.label} variant={filter === item.id ? 'primary' : 'ghost'} compact onPress={() => setFilter(item.id)} /></View>)}
      </View>

      <SectionTitle title={filter === 'active' ? 'Активные задания' : filter === 'completed' ? 'История выполнения' : 'Все задания'} subtitle={`${DAILY_QUEST_COUNT} новых миссий каждый день — выбирай, с чего начать`} />
      {visibleQuests.length ? visibleQuests.map((quest) => (
        <QuestCard key={quest.id} quest={quest} focusSession={focusSessions[quest.id]} onStartFocus={startQuestFocus} onFocusTick={recordFocusSecond} onCancelFocus={cancelQuestFocus} onComplete={handleComplete} onPlay={openMusicMission} busy={busy} />
      )) : <EmptyState emoji="📒" title={filter === 'completed' ? 'Пока нет выполненных миссий' : 'Все миссии на сегодня закрыты'} description={filter === 'completed' ? 'Выполненные задания появятся здесь.' : 'Новые ежедневные задания появятся завтра.'} />}
    </Screen>
  );
}
