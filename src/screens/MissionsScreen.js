import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { Text, View } from 'react-native';
import QuestCard from '../components/QuestCard';
import { Card, EmptyState, GameButton, ProgressBar, Screen } from '../components/ui';
import { COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getDateLabel } from '../utils/date';
import { formatTimeLeft, isOpen, isRecentlyCompleted } from '../quests/catalog';
import { useNow } from '../quests/useQuestClock';

const SECTIONS = [
  { type: 'daily', title: 'Ежедневные', icon: '☀️', color: COLORS.rose, done: 'Все ежедневные миссии выполнены!' },
  { type: 'weekly', title: 'Еженедельные', icon: '📅', color: COLORS.gold, done: 'Все еженедельные миссии выполнены!' },
];

export default function MissionsScreen() {
  const navigation = useNavigation();
  const quests = useGameStore((s) => s.quests);
  const now = useNow();
  const [tab, setTab] = useState('open');
  const completed = quests
    .filter((quest) => isRecentlyCompleted(quest, now))
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  const openQuest = (quest) => navigation.navigate(quest.route);

  return (
    <Screen>
      <View>
        <Text style={{ color: COLORS.muted, fontSize: 11, textTransform: 'capitalize' }}>{getDateLabel()}</Text>
        <Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Миссии клуба</Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>Просто играй: прогресс и награды засчитываются сами.</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 7 }}>
        <GameButton title="Задания" variant={tab === 'open' ? 'primary' : 'ghost'} compact style={{ flex: 1 }} onPress={() => setTab('open')} />
        <GameButton title={`Выполненные · ${completed.length}`} variant={tab === 'completed' ? 'primary' : 'ghost'} compact style={{ flex: 1 }} onPress={() => setTab('completed')} />
      </View>

      {tab === 'open' ? SECTIONS.map((section) => (
        <QuestSection key={section.type} section={section} quests={quests.filter((quest) => quest.quest_type === section.type && Date.parse(quest.expires_at) > now)} now={now} onOpen={openQuest} />
      )) : completed.length ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: COLORS.muted, fontSize: 11 }}>Выполненные миссии хранятся здесь сутки, потом исчезают.</Text>
          {completed.map((quest) => <QuestCard key={quest.id} quest={quest} now={now} />)}
        </View>
      ) : (
        <EmptyState emoji="📒" title="Пока нет выполненных миссий" description="Выполненные за последние сутки миссии появятся здесь." />
      )}
    </Screen>
  );
}

function QuestSection({ section, quests, now, onOpen }) {
  if (!quests.length) return null;
  const open = quests.filter((quest) => isOpen(quest, now));
  const done = quests.filter((quest) => quest.status === 'completed');
  const coins = (list) => list.reduce((sum, quest) => sum + quest.reward_coins, 0);
  const timeLeft = formatTimeLeft(Date.parse(quests[0].expires_at) - now);
  return (
    <View testID={`section-${section.type}`} style={{ gap: 10 }}>
      <Card padding={13}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <Text style={{ fontSize: 25 }}>{section.icon}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 17 }}>{section.title}</Text>
            <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>{`Обновятся через ${timeLeft}`}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 15 }}>{`${done.length} из ${quests.length}`}</Text>
            <Text style={{ color: '#9A6B22', fontWeight: '900', fontSize: 11, marginTop: 2 }}>{`● ${coins(done)}/${coins(quests)} монет`}</Text>
          </View>
        </View>
        <View style={{ marginTop: 10 }}><ProgressBar value={(done.length / quests.length) * 100} color={section.color} /></View>
      </Card>
      {open.length ? open.map((quest) => <QuestCard key={quest.id} quest={quest} now={now} onOpen={onOpen} />) : (
        <EmptyState emoji="🎉" title={section.done} description={`Новые появятся через ${timeLeft}.`} />
      )}
    </View>
  );
}
