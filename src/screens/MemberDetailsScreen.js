import React from 'react';
import { Image, Pressable, Text, View, Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import PixelCharacter from '../components/PixelCharacter';
import { Card, GameButton, Pill, ProgressBar, Screen } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getBondRank } from '../services/ProgressService';

export default function MemberDetailsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { memberId } = route.params || {};
  const member = MEMBERS.find((m) => m.id === memberId) || MEMBERS[0];
  const data = useGameStore((s) => s.members.find((m) => m.id === member.id)) || { bond_points: 0 };
  const profile = useGameStore((s) => s.profile);
  const inventory = useGameStore((s) => s.inventory);
  const chooseDefault = useGameStore((s) => s.chooseDefaultMember);
  const settings = useGameStore((s) => s.settings);
  const isUnlocked = data.is_unlocked === 1 || data.is_unlocked === true;
  const isDefault = profile?.selected_member_id === member.id;
  const rank = getBondRank(data.bond_points);
  const progress = rank.next ? ((data.bond_points - rank.from) / (rank.next - rank.from)) * 100 : 100;

  const setDefault = async () => {
    try { await chooseDefault(member.id); Alert.alert('Готово', `${member.shortName} теперь фокус-персонаж по умолчанию.`); }
    catch (e) { Alert.alert('Ошибка', e.message); }
  };

  if (!isUnlocked) {
    return (
      <Screen>
        <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ionicons name="arrow-back" size={19} color={COLORS.ink} /><Text style={{ color: COLORS.ink, fontWeight: '800', fontSize: 13 }}>Назад</Text></Pressable>
        <Card style={{ alignItems: 'center', padding: 24 }}>
          <Ionicons name="lock-closed" size={44} color={COLORS.plum} />
          <Text style={{ color: COLORS.ink, fontSize: 20, fontWeight: '900', marginTop: 12 }}>Героиня пока закрыта</Text>
          <Text style={{ color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 8 }}>Персонаж может выпасть из Радио клуба. Выполняй задания, копи монеты и пробуй крутки.</Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 }}><Ionicons name="arrow-back" size={19} color={COLORS.ink} /><Text style={{ color: COLORS.ink, fontWeight: '800', fontSize: 13 }}>Назад к участницам</Text></Pressable>
      <Card style={{ alignItems: 'center', padding: 18 }}>
        <View style={{ width: 190, height: 185, backgroundColor: member.accent + '22', borderRadius: 25, alignItems: 'center', justifyContent: 'center' }}>
          <PixelCharacter memberId={member.id} size={175} state="happy" reduceMotion={settings.reducedAnimations} accessories={inventory.filter((item) => item.is_equipped && item.equipped_member_id === member.id)} />
        </View>
        <Text style={{ color: COLORS.ink, fontSize: 22, fontWeight: '900', marginTop: 12 }}>{member.name}</Text>
        <Pill label={member.instrument} color={COLORS.lavenderLight} style={{ marginTop: 7 }} />
        <Text style={{ color: COLORS.muted, textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 12 }}>{member.description}</Text>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Уровень дружбы</Text>
          <Pill label={rank.title} color={COLORS.roseLight} />
        </View>
        <Text style={{ color: COLORS.rose, fontSize: 27, fontWeight: '900', marginTop: 10 }}>♡ {data.bond_points} BP</Text>
        <ProgressBar value={progress} color={COLORS.rose} height={10} />
        <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 7 }}>{rank.next ? `${rank.next - data.bond_points} очков до следующего ранга` : 'Достигнут максимальный ранг дружбы'}</Text>
        <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 9 }}>За каждое впервые выполненное задание, назначенное этой участнице, начисляется 5 Bond Points.</Text>
      </Card>

      <Card>
        <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Роль в клубе</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 10 }}>
          <Text style={{ fontSize: 28 }}>{member.id === 'ritsu' ? '🥁' : member.id === 'tsumugi' ? '🎹' : '🎸'}</Text>
          <View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '800' }}>{member.instrument}</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 2 }}>Новая участница клуба. Продолжай развивать отношения и повышать её Bond Points.</Text></View>
        </View>
      </Card>
      <GameButton title={isDefault ? 'Фокус-персонаж по умолчанию' : 'Выбрать для новых заданий'} icon={isDefault ? '★' : '♡'} disabled={isDefault} onPress={setDefault} />
    </Screen>
  );
}
