import React from 'react';
import { Text, View } from 'react-native';
import { IconText } from './Icon';
import { Meter, RowCard, Tag } from './ClubUi';
import { COLORS } from '../utils/constants';
import { COMPLETED_VISIBLE_MS, formatTimeLeft } from '../quests/catalog';

const TYPE_STYLE = {
  daily: { label: 'Ежедневное', tile: '#D9E8F5', bar: COLORS.rose, text: '#35597C' },
  weekly: { label: 'Еженедельное', tile: '#FBE9BF', bar: COLORS.gold, text: '#765417' },
};

// A mission. An open one shows its progress and opens the right screen when
// tapped; it completes by itself, there is nothing to start or confirm.
export default function QuestCard({ quest, now, onOpen }) {
  const look = TYPE_STYLE[quest.quest_type] || TYPE_STYLE.daily;
  const completed = quest.status === 'completed';
  const canOpen = !completed && Boolean(quest.route && onOpen);
  return (
    <RowCard
      testID={`quest-${quest.id}`} icon={quest.icon} color={completed ? '#DDF0E1' : look.tile}
      title={quest.title} subtitle={quest.description} onPress={canOpen ? () => onOpen(quest) : undefined}
    >
      <View style={{ gap: 8, marginTop: 10 }}>
        {completed ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Tag icon="check" label="Награда получена" color="#DDF0E1" textColor="#2F6340" />
            <Tag label={look.label} color={look.tile} textColor={look.text} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View style={{ flex: 1 }}><Meter value={(quest.progress / quest.target) * 100} color={look.bar} /></View>
            <Text testID={`quest-progress-${quest.id}`} style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>{`${quest.progress}/${quest.target}`}</Text>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <IconText icon="coin" style={{ color: '#8A5E1C', fontWeight: '900', fontSize: 13 }}>{`${quest.reward_coins} монет`}</IconText>
          <IconText icon="sparkle" style={{ color: '#45668C', fontWeight: '900', fontSize: 13 }}>{`${quest.reward_xp} XP`}</IconText>
          <View style={{ flex: 1 }} />
          {canOpen ? <Text style={{ color: COLORS.plum, fontWeight: '900', fontSize: 13 }}>Перейти ›</Text> : null}
        </View>
        {completed ? (
          <Text style={{ color: COLORS.muted, fontSize: 12 }}>{`Исчезнет через ${formatTimeLeft(Date.parse(quest.completed_at) + COMPLETED_VISIBLE_MS - now)}`}</Text>
        ) : null}
      </View>
    </RowCard>
  );
}
