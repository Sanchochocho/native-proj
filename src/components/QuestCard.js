import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Pill, ProgressBar } from './ui';
import { COLORS } from '../utils/constants';
import { COMPLETED_VISIBLE_MS, formatTimeLeft } from '../quests/catalog';

const TYPE_STYLE = {
  daily: { label: 'Ежедневное', tile: COLORS.blueLight, bar: COLORS.rose, pill: COLORS.blueLight, text: '#4E7283' },
  weekly: { label: 'Еженедельное', tile: COLORS.goldLight, bar: COLORS.gold, pill: COLORS.goldLight, text: '#8C682F' },
};

// A mission. An open one shows its progress and opens the right screen when
// tapped; it completes by itself, there is nothing to start or confirm.
export default function QuestCard({ quest, now, onOpen }) {
  const look = TYPE_STYLE[quest.quest_type] || TYPE_STYLE.daily;
  const completed = quest.status === 'completed';
  const canOpen = !completed && Boolean(quest.route && onOpen);
  return (
    <Pressable
      testID={`quest-${quest.id}`}
      disabled={!canOpen}
      accessibilityRole={canOpen ? 'button' : undefined}
      onPress={() => onOpen?.(quest)}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Card padding={12}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
          <View style={{ width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: completed ? COLORS.mintLight : look.tile }}>
            <Text style={{ fontSize: 22 }}>{quest.icon}</Text>
          </View>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900', lineHeight: 19 }}>{quest.title}</Text>
            <Text style={{ color: COLORS.muted, fontSize: 11, lineHeight: 16 }}>{quest.description}</Text>
            {completed ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Pill label="✓ Награда получена" color={COLORS.mintLight} textColor="#527B5D" />
                <Pill label={look.label} color={look.pill} textColor={look.text} />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <View style={{ flex: 1 }}><ProgressBar value={(quest.progress / quest.target) * 100} color={look.bar} height={10} /></View>
                <Text testID={`quest-progress-${quest.id}`} style={{ color: COLORS.ink, fontSize: 11, fontWeight: '900' }}>{`${quest.progress}/${quest.target}`}</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <Text style={{ color: '#9A6B22', fontWeight: '900', fontSize: 12 }}>{`● ${quest.reward_coins} монет`}</Text>
              <Text style={{ color: '#55759A', fontWeight: '900', fontSize: 12 }}>{`✦ ${quest.reward_xp} XP`}</Text>
              <View style={{ flex: 1 }} />
              {canOpen ? <Text style={{ color: COLORS.plum, fontWeight: '900', fontSize: 11 }}>Перейти →</Text> : null}
            </View>
            {completed ? (
              <Text style={{ color: COLORS.muted, fontSize: 10 }}>{`Исчезнет через ${formatTimeLeft(Date.parse(quest.completed_at) + COMPLETED_VISIBLE_MS - now)}`}</Text>
            ) : null}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
