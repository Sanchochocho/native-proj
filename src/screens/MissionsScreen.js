import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { Text, View } from 'react-native';
import Icon, { IconText } from '../components/Icon';
import QuestCard from '../components/QuestCard';
import { Chip, HeroPanel, LOOK, Meter, PageHeader } from '../components/ClubUi';
import { EmptyState, Screen } from '../components/ui';
import { COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { formatTimeLeft, isOpen, isRecentlyCompleted } from '../quests/catalog';
import { useNow } from '../quests/useQuestClock';

const SECTIONS = [
  { type: 'daily', title: 'Ежедневные', icon: 'sun', color: COLORS.rose, done: 'Все ежедневные миссии выполнены!' },
  { type: 'weekly', title: 'Еженедельные', icon: 'calendar', color: LOOK.gold, done: 'Все еженедельные миссии выполнены!' },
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
      <PageHeader eyebrow="LIGHT MUSIC CLUB / MISSIONS" title="Миссии клуба" subtitle="Просто играй: награды засчитываются сами." />

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Задания" selected={tab === 'open'} style={{ flex: 1 }} onPress={() => setTab('open')} />
        <Chip label={`Выполненные · ${completed.length}`} selected={tab === 'completed'} style={{ flex: 1.3 }} onPress={() => setTab('completed')} />
      </View>

      {tab === 'open' ? SECTIONS.map((section) => (
        <QuestSection key={section.type} section={section} quests={quests.filter((quest) => quest.quest_type === section.type && Date.parse(quest.expires_at) > now)} now={now} onOpen={openQuest} />
      )) : completed.length ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 18 }}>Выполненные миссии хранятся здесь сутки, потом исчезают.</Text>
          {completed.map((quest) => <QuestCard key={quest.id} quest={quest} now={now} />)}
        </View>
      ) : (
        <EmptyState icon="book" title="Пока нет выполненных миссий" description="Выполненные за последние сутки миссии появятся здесь." />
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
      <HeroPanel style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View style={{ width: 46, height: 46, borderRadius: 13, borderWidth: 2, borderColor: LOOK.gold, backgroundColor: '#64496F', alignItems: 'center', justifyContent: 'center' }}><Icon name={section.icon} size={30} /></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ flex: 1, color: LOOK.cream, fontWeight: '900', fontSize: 17 }}>{section.title}</Text>
              <Text style={{ color: LOOK.cream, fontWeight: '900', fontSize: 16 }}>{`${done.length} из ${quests.length}`}</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8, marginTop: 1 }}>
              <Text style={{ color: LOOK.soft, fontSize: 12 }}>{`Обновятся через ${timeLeft}`}</Text>
              <IconText icon="coin" style={{ color: LOOK.gold, fontWeight: '900', fontSize: 12 }}>{`${coins(done)}/${coins(quests)} монет`}</IconText>
            </View>
          </View>
        </View>
        <Meter value={(done.length / quests.length) * 100} color={section.color} track={LOOK.darkDeep} border="#1E1626" />
      </HeroPanel>
      {open.length ? open.map((quest) => <QuestCard key={quest.id} quest={quest} now={now} onOpen={onOpen} />) : (
        <EmptyState icon="party" title={section.done} description={`Новые появятся через ${timeLeft}.`} />
      )}
    </View>
  );
}
