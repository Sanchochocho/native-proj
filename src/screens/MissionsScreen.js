import React, { useMemo, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { Alert, Text, View } from 'react-native';
import QuestCard from '../components/QuestCard';
import QuestFormModal from '../components/QuestFormModal';
import { Card, EmptyState, GameButton, Pill, Screen, SectionTitle, useUiSound } from '../components/ui';
import { COLORS } from '../utils/constants';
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
  const profile = useGameStore((s) => s.profile);
  const busy = useGameStore((s) => s.busy);
  const addQuest = useGameStore((s) => s.addQuest);
  const editQuest = useGameStore((s) => s.editQuest);
  const removeQuest = useGameStore((s) => s.removeQuest);
  const finishQuest = useGameStore((s) => s.finishQuest);
  const focusSessions = useGameStore((s) => s.focusSessions);
  const startQuestFocus = useGameStore((s) => s.startQuestFocus);
  const recordFocusSecond = useGameStore((s) => s.recordFocusSecond);
  const cancelQuestFocus = useGameStore((s) => s.cancelQuestFocus);
  const activity = useGameStore((s) => s.activity);
  const playSound = useUiSound();
  const [filter, setFilter] = useState('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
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
      playSound(result.newlyUnlockedMembers?.length ? 'unlock' : 'success');
      const newHeroes = (result.newlyUnlockedMembers || []).map((id) => members.find((m) => m.id === id)?.name).filter(Boolean);
      Alert.alert(result.levelUp ? 'Новый уровень клуба! ✨' : 'Отличная работа! 🎵', `+${result.xp} XP\n+${result.coins} Club Coins\n+${result.bond} Bond Points для ${members.find((m) => m.id === result.memberId)?.shortName || 'участницы'}${result.newlyUnlocked?.length ? '\n\nОткрыты новые достижения!' : ''}${newHeroes.length ? `\n\nК клубу присоединилась: ${newHeroes.join(', ')}` : ''}`);
    } catch (e) { Alert.alert('Не удалось завершить задание', e.message || 'Попробуй ещё раз.'); }
  };

  const handleDelete = (quest) => Alert.alert('Отменить задание?', `«${quest.title}» останется в истории со статусом «Отменено».`, [
    { text: 'Оставить', style: 'cancel' },
    { text: 'Отменить', style: 'destructive', onPress: async () => { try { await removeQuest(quest.id); } catch (e) { Alert.alert('Ошибка', e.message); } } },
  ]);

  const openCreate = () => { setEditing(null); setModalVisible(true); };
  const openMusicMission = (quest) => navigation.navigate('Arcade', { questId: quest.id });
  const openEdit = (quest) => { setEditing(quest); setModalVisible(true); };
  const saveQuest = async (input) => {
    if (editing) await editQuest(editing.id, input);
    else await addQuest(input);
  };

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

      <SectionTitle title={filter === 'active' ? 'Активные задания' : filter === 'completed' ? 'История выполнения' : 'Все задания'} subtitle="Выполняй миссии, развивай клуб и открывай новые возможности" right={<GameButton title="+ Добавить" compact onPress={openCreate} />} />
      {visibleQuests.length ? visibleQuests.map((quest) => (
        <QuestCard key={quest.id} quest={quest} focusSession={focusSessions[quest.id]} onStartFocus={startQuestFocus} onFocusTick={recordFocusSecond} onCancelFocus={cancelQuestFocus} onComplete={handleComplete} onPlay={openMusicMission} onEdit={openEdit} onDelete={handleDelete} busy={busy} />
      )) : <EmptyState emoji="📒" title="Пока здесь тихо" description={filter === 'completed' ? 'Заверши первое задание — оно появится в истории.' : 'Добавь собственное задание или дождись ежедневных миссий.'} action={<GameButton title="Создать задание" onPress={openCreate} />} />}
      <QuestFormModal visible={modalVisible} onClose={() => setModalVisible(false)} onSave={saveQuest} initialValue={editing} defaultMemberId={profile?.selected_member_id || 'yui'} availableMembers={members} busy={busy} />
    </Screen>
  );
}
