import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import { PixelPanel, Pill, ProgressBar, Screen } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getBondRank, getLevelProgress } from '../services/ProgressService';

export default function MembersScreen() {
  const navigation = useNavigation();
  const members = useGameStore((s) => s.members);
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const settings = useGameStore((s) => s.settings);
  const level = getLevelProgress(club?.total_xp || 0);
  const unlockedCount = members.filter((member) => member.is_unlocked === 1 || member.is_unlocked === true).length;

  return (
    <Screen>
      <View>
        <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>LIGHT MUSIC CLUB / ROSTER</Text>
        <Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 3 }}>Герои клуба</Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Знакомься с участницами и укрепляй дружбу.</Text>
      </View>

      <PixelPanel dark style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 48, height: 48, backgroundColor: '#75627A', borderWidth: 2, borderColor: '#F6DEDC', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26 }}>🎤</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#FFF7EF', fontWeight: '900', fontSize: 13 }}>Состав клуба: {unlockedCount}/5</Text>
          <Text style={{ color: '#DFD2E3', fontSize: 9, marginTop: 3 }}>Новые участницы присоединяются при повышении уровня.</Text>
          <View style={{ marginTop: 7 }}><ProgressBar value={(unlockedCount / 5) * 100} color={COLORS.gold} track="#6B596E" height={8} /></View>
        </View>
      </PixelPanel>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {MEMBERS.map((member) => {
          const data = members.find((row) => row.id === member.id) || { bond_points: 0, is_unlocked: 0 };
          const unlocked = data.is_unlocked === 1 || data.is_unlocked === true;
          const rank = getBondRank(data.bond_points);
          const pct = rank.next ? ((data.bond_points - rank.from) / (rank.next - rank.from)) * 100 : 100;
          const selected = profile?.selected_member_id === member.id;
          return (
            <Pressable key={member.id} onPress={() => {
              if (unlocked) navigation.navigate('MemberDetails', { memberId: member.id });
              else Alert.alert('Героиня пока закрыта', `${member.shortName} присоединится к клубу на ${member.unlockLevel} уровне. Текущий уровень: ${level.level}.`);
            }} style={{ width: '48.5%' }}>
              <View style={{ backgroundColor: unlocked ? '#FFF9EF' : '#E7E0E2', borderWidth: selected ? 3 : 2, borderColor: selected ? COLORS.rose : COLORS.plumDark, borderRadius: 4, padding: 9, minHeight: 236 }}>
                <View style={{ alignItems: 'center', backgroundColor: unlocked ? member.accent + '25' : '#D2C9CF', borderWidth: 1, borderColor: '#C8B6BE', paddingTop: 3, marginBottom: 8, minHeight: 120, justifyContent: 'center' }}>
                  <PixelCharacter memberId={member.id} size={108} state={unlocked ? 'idle' : 'idle'} reduceMotion={settings.reducedAnimations} style={{ opacity: unlocked ? 1 : 0.15 }} />
                  {!unlocked ? <View style={{ position: 'absolute', width: 39, height: 39, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4E3D52', borderWidth: 2, borderColor: '#FFF1E4' }}><Ionicons name="lock-closed" size={20} color="#FFF1E4" /></View> : null}
                  {selected && unlocked ? <Pill label="ФОКУС" color={COLORS.roseLight} textColor={COLORS.plum} style={{ position: 'absolute', top: 5, right: 5 }} /> : null}
                </View>
                <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{unlocked ? member.name : '???'}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 3 }}>{unlocked ? member.instrument : `Откроется на ур. ${member.unlockLevel}`}</Text>
                {unlocked ? (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9, marginBottom: 5 }}>
                      <Text style={{ color: COLORS.muted, fontSize: 8 }}>♡ {data.bond_points} BP</Text>
                      <Text style={{ color: COLORS.plum, fontSize: 8, fontWeight: '900' }}>{rank.title}</Text>
                    </View>
                    <ProgressBar value={pct} color={COLORS.rose} height={6} />
                  </>
                ) : (
                  <Text style={{ color: COLORS.plum, fontSize: 8, fontWeight: '900', marginTop: 12 }}>★ ПОВЫШАЙ УРОВЕНЬ КЛУБА</Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
