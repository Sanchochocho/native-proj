import React, { useEffect, useState } from 'react';
import { Alert, AppState, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Pill, GameButton } from './ui';
import { CATEGORIES, DIFFICULTIES, COLORS, MEMBERS } from '../utils/constants';

export default function QuestCard({ quest, focusSession, onStartFocus, onFocusTick, onCancelFocus, onComplete, onPlay, onEdit, onDelete, busy }) {
  const cat = CATEGORIES.find((c) => c.id === quest.category) || CATEGORIES[0];
  const difficulty = DIFFICULTIES[quest.difficulty] || DIFFICULTIES.Easy;
  const member = MEMBERS.find((m) => m.id === quest.focus_member_id);
  const isActive = quest.status === 'active';
  const isCompleted = quest.status === 'completed';
  const screenFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  const isSessionActive = focusSession?.status === 'active';
  useEffect(() => {
    if (!isSessionActive || !appActive || !screenFocused) return undefined;
    const timer = setInterval(() => { Promise.resolve(onFocusTick?.(quest.id)).catch(() => {}); }, 1000);
    return () => clearInterval(timer);
  }, [isSessionActive, appActive, screenFocused, quest.id, onFocusTick]);
  const secondsLeft = Math.max(0, (focusSession?.required_seconds || 0) - (focusSession?.elapsed_seconds || 0));
  const startSession = async () => {
    try { await onStartFocus?.(quest.id); }
    catch (error) { Alert.alert('Не удалось начать сессию', error.message || 'Попробуй ещё раз.'); }
  };
  const confirmComplete = () => Alert.alert('Задание выполнено?', `Сессия фокусировки завершена. Ты действительно сделал(а) «${quest.title}»?`, [
    { text: 'Ещё работаю', style: 'cancel' },
    { text: 'Да, готово', onPress: () => onComplete?.(quest) },
  ]);
  const confirmCancelSession = () => Alert.alert('Прервать фокус-сессию?', 'Накопленное время этой сессии будет сброшено.', [
    { text: 'Продолжить', style: 'cancel' },
    { text: 'Прервать', style: 'destructive', onPress: () => onCancelFocus?.(quest.id) },
  ]);
  return (
    <Card padding={13}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ width: 42, height: 42, backgroundColor: COLORS.lavenderLight, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={cat.icon} size={21} color={COLORS.plum} />
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900', lineHeight: 19 }}>{quest.title}</Text>
          {quest.description ? <Text style={{ color: COLORS.muted, fontSize: 11, lineHeight: 16 }}>{quest.description}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            <Pill label={cat.label} />
            <Pill label={difficulty.label} color={difficulty.color + '35'} textColor={COLORS.ink} />
            <Pill label={quest.quest_type === 'daily' ? 'Ежедневное' : 'Моё задание'} color={quest.quest_type === 'daily' ? COLORS.blueLight : '#F6E8E1'} textColor={quest.quest_type === 'daily' ? '#4E7283' : '#916A5C'} />
          </View>
          <Text style={{ fontSize: 10, color: COLORS.muted, marginTop: 2 }}>Фокус: {member?.shortName || 'Юи'} · {quest.local_date}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
            <Text style={{ color: '#6887A7', fontWeight: '900', fontSize: 11 }}>✦ {quest.reward_xp} XP</Text>
            <Text style={{ color: '#B8873D', fontWeight: '900', fontSize: 11 }}>● {quest.reward_coins} монет</Text>
            {isCompleted ? <Pill label="Выполнено" color={COLORS.mintLight} textColor="#527B5D" /> : null}
            {quest.status === 'expired' ? <Pill label="Истекло" color="#F1E8E7" textColor="#9B7775" /> : null}
            {quest.status === 'cancelled' ? <Pill label="Отменено" color="#F1E8E7" textColor="#9B7775" /> : null}
          </View>
        </View>
      </View>
      {isActive ? (
        <View style={{ gap: 7, marginTop: 12 }}>
          {quest.category === 'Music Practice' ? (
            <GameButton title="Играть и подтвердить практику" icon="♫" variant="gold" onPress={() => onPlay?.(quest)} compact />
          ) : !focusSession ? (
            <GameButton title={`Начать фокус-сессию · ${Math.ceil(({ Easy: 60, Medium: 120, Hard: 180 }[quest.difficulty] || 60) / 60)} мин`} icon="▶" onPress={startSession} compact />
          ) : focusSession.status === 'active' ? (
            <View style={{ padding: 10, backgroundColor: COLORS.lavenderLight, borderRadius: 10, alignItems: 'center' }}>
              <Text style={{ color: COLORS.plum, fontWeight: '900', fontSize: 13 }}>Фокус-сессия · {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</Text>
              <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>{appActive && screenFocused ? 'Таймер идёт, пока открыт экран задания' : 'Таймер на паузе'}</Text>
            </View>
          ) : focusSession.status === 'completed' ? (
            <GameButton title="Подтвердить выполнение" icon="✓" onPress={confirmComplete} loading={busy} compact />
          ) : (
            <Text style={{ color: COLORS.danger, fontSize: 11 }}>Статус сессии не распознан. Перезапусти приложение.</Text>
          )}
          {isSessionActive ? <GameButton title="Прервать сессию" variant="ghost" onPress={confirmCancelSession} compact /> : null}
          {quest.quest_type === 'custom' ? <View style={{ flexDirection: 'row', gap: 8 }}><GameButton title="Изменить" variant="soft" onPress={() => onEdit?.(quest)} compact style={{ flex: 1 }} /><GameButton title="×" variant="ghost" onPress={() => onDelete?.(quest)} compact /></View> : null}
        </View>
      ) : null}
    </Card>
  );
}
