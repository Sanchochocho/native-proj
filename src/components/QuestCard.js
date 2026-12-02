import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Pill, GameButton } from './ui';
import { CATEGORIES, DIFFICULTIES, COLORS, MEMBERS } from '../utils/constants';

export default function QuestCard({ quest, onComplete, onPlay, onEdit, onDelete, busy }) {
  const cat = CATEGORIES.find((c) => c.id === quest.category) || CATEGORIES[0];
  const difficulty = DIFFICULTIES[quest.difficulty] || DIFFICULTIES.Easy;
  const member = MEMBERS.find((m) => m.id === quest.focus_member_id);
  const isActive = quest.status === 'active';
  const isCompleted = quest.status === 'completed';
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
            {quest.quest_type === 'daily' ? <Pill label="Ежедневное" color={COLORS.blueLight} textColor="#4E7283" /> : <Pill label="Моё задание" color="#F6E8E1" textColor="#916A5C" />}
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
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <GameButton title="Выполнено" icon="✓" onPress={() => onComplete?.(quest)} loading={busy} style={{ flex: 1 }} compact />
          {quest.category === 'Music Practice' ? <GameButton title="Играть" icon="♫" variant="gold" onPress={() => onPlay?.(quest)} compact /> : null}
          {quest.quest_type === 'custom' ? <GameButton title="Изменить" variant="soft" onPress={() => onEdit?.(quest)} compact /> : null}
          {quest.quest_type === 'custom' ? <GameButton title="×" variant="ghost" onPress={() => onDelete?.(quest)} compact /> : null}
        </View>
      ) : null}
    </Card>
  );
}
