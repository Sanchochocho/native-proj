import React from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { HeroPanel, IconTile, LOOK, Meter, PageHeader, RowCard, Tag } from '../components/ClubUi';
import { Screen, SectionTitle } from '../components/ui';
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
      <PageHeader eyebrow="LIGHT MUSIC CLUB / AWARDS" title="Достижения" subtitle="Каждая маленькая победа заслуживает внимания." onBack={() => navigation.goBack()} />
      <HeroPanel style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Text style={{ color: LOOK.cream, fontWeight: '900', fontSize: 16 }}>Коллекция клуба</Text><Text style={{ color: LOOK.soft, fontSize: 12, marginTop: 2 }}>Открыто достижений</Text></View>
          <Text style={{ color: LOOK.gold, fontWeight: '900', fontSize: 26 }}>{unlocked}/{achievements.length}</Text>
        </View>
        <Meter value={achievements.length ? (unlocked / achievements.length) * 100 : 0} color={LOOK.gold} track={LOOK.darkDeep} border="#1E1626" />
      </HeroPanel>
      <SectionTitle title="Твои награды" subtitle="Достижения открываются автоматически." />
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
          <RowCard
            key={achievement.code} title={achievement.title} subtitle={achievement.description}
            tile={<IconTile color={isUnlocked ? '#FBE9BF' : '#EFE7E4'}><Ionicons name={achievement.icon} size={23} color={isUnlocked ? '#8A5E1C' : '#8E7F90'} /></IconTile>}
            right={<Tag icon={isUnlocked ? 'check' : undefined} label={isUnlocked ? 'Открыто' : 'Закрыто'} color={isUnlocked ? '#DDF0E1' : '#EFE7E4'} textColor={isUnlocked ? '#2F6340' : '#6F6074'} />}
          >
            {isUnlocked ? <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 8 }}>Получено: {new Date(achievement.unlockedAt).toLocaleDateString('ru-RU')}</Text> : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 10 }}>
                <View style={{ flex: 1 }}><Meter value={progress} color={COLORS.gold} /></View>
                <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{Math.round(progress)}%</Text>
              </View>
            )}
          </RowCard>
        );
      })}
      <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' }}>Достижения — это отметки прогресса. Они не расходуются и не дают случайных наград.</Text>
    </Screen>
  );
}
