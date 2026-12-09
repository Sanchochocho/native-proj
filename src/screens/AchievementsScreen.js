import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Pill, ProgressBar, Screen, SectionTitle } from '../components/ui';
import { COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getClubLevel } from '../services/ProgressService';

export default function AchievementsScreen() {
  const navigation = useNavigation();
  const achievements = useGameStore((s) => s.achievements);
  const club = useGameStore((s) => s.club);
  const unlocked = achievements.filter((a) => a.unlockedAt).length;
  const inventory = useGameStore((s) => s.inventory);
  const members = useGameStore((s) => s.members);
  const maxBond = Math.max(0, ...members.map((m) => m.bond_points || 0));
  const level = getClubLevel(club?.total_xp || 0);
  const completed = club?.total_completed_quests || 0;
  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ionicons name="arrow-back" size={19} color={COLORS.ink} /><Text style={{ color: COLORS.ink, fontWeight: '800', fontSize: 13 }}>Назад</Text></Pressable>
      <View><Text style={{ color: COLORS.muted, fontSize: 11 }}>CLUB COLLECTION</Text><Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Достижения</Text><Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Каждая маленькая победа заслуживает внимания.</Text></View>
      <Card padding={15}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><View><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 14 }}>Коллекция клуба</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>Открыто достижений</Text></View><Text style={{ color: COLORS.plum, fontWeight: '900', fontSize: 26 }}>{unlocked}/{achievements.length}</Text></View>
        <ProgressBar value={achievements.length ? (unlocked / achievements.length) * 100 : 0} color={COLORS.gold} height={9} />
      </Card>
      <SectionTitle title="Твои награды" subtitle="Достижения открываются автоматически" />
      {achievements.map((achievement) => {
        const isUnlocked = Boolean(achievement.unlockedAt);
        let progress = 0;
        if (achievement.code === 'FIRST_QUEST') progress = Math.min(100, completed * 100);
        if (achievement.code === 'QUEST_5') progress = Math.min(100, completed / 5 * 100);
        if (achievement.code === 'QUEST_10') progress = Math.min(100, completed / 10 * 100);
        if (achievement.code === 'CLUB_LEVEL_3') progress = Math.min(100, level / 3 * 100);
        if (achievement.code === 'FIRST_PURCHASE') progress = Math.min(100, inventory.length * 100);
        if (achievement.code === 'BOND_25') progress = Math.min(100, maxBond / 25 * 100);
        return (
          <Card key={achievement.code} padding={13} style={{ opacity: isUnlocked ? 1 : 0.78 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: isUnlocked ? COLORS.goldLight : '#F0EAE7', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={achievement.icon} size={23} color={isUnlocked ? '#A47A3E' : '#9B9098'} /></View>
              <View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>{achievement.title}</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>{achievement.description}</Text></View>
              <Pill label={isUnlocked ? 'Открыто' : 'Закрыто'} color={isUnlocked ? COLORS.mintLight : '#F0EAE7'} textColor={isUnlocked ? '#557B60' : '#968A91'} />
            </View>
            {!isUnlocked ? <View style={{ marginTop: 10 }}><ProgressBar value={progress} color={COLORS.gold} height={5} /><Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 4 }}>{progress > 0 ? `${Math.round(progress)}%` : 'Продолжай выполнять задания'}</Text></View> : <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 8 }}>Получено: {new Date(achievement.unlockedAt).toLocaleDateString('ru-RU')}</Text>}
          </Card>
        );
      })}
      <Text style={{ color: COLORS.muted, fontSize: 10, textAlign: 'center' }}>Достижения — это отметки прогресса. Они не расходуются и не дают случайных наград.</Text>
    </Screen>
  );
}
