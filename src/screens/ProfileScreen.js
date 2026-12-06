import React, { useState } from 'react';
import * as Notifications from 'expo-notifications';
import { Alert, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card, GameButton, Pill, ProgressBar, Screen, SectionTitle } from '../components/ui';
import PixelCharacter from '../components/PixelCharacter';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getLevelProgress } from '../services/ProgressService';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const members = useGameStore((s) => s.members);
  const inventory = useGameStore((s) => s.inventory);
  const changeNickname = useGameStore((s) => s.changeNickname);
  const resetProgress = useGameStore((s) => s.resetProgress);
  const [editVisible, setEditVisible] = useState(false);
  const [nickname, setNickname] = useState(profile?.nickname || 'Player');
  const selectedMember = MEMBERS.find((m) => m.id === profile?.selected_member_id) || MEMBERS[0];
  const level = getLevelProgress(club?.total_xp || 0);
  const bestBond = Math.max(0, ...members.map((m) => m.bond_points || 0));

  const saveName = async () => {
    if (nickname.trim().length > 20) { Alert.alert('Слишком длинное имя', 'Максимум 20 символов.'); return; }
    try { await changeNickname(nickname); setEditVisible(false); }
    catch (e) { Alert.alert('Ошибка', e.message); }
  };

  const askReset = () => Alert.alert('Сбросить игровой прогресс?', 'Будут удалены профиль, задания, монеты, покупки, достижения и история. Это действие нельзя отменить.', [
    { text: 'Отмена', style: 'cancel' },
    { text: 'Сбросить', style: 'destructive', onPress: async () => {
      try {
        await Notifications.cancelAllScheduledNotificationsAsync();
        await resetProgress();
      } catch (e) { Alert.alert('Не удалось сбросить прогресс', e.message); }
    } },
  ]);

  return (
    <Screen>
      <View><Text style={{ color: COLORS.muted, fontSize: 11 }}>PLAYER CARD</Text><Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Профиль</Text></View>
      <Card padding={16}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 82, height: 82, backgroundColor: COLORS.roseLight, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}><PixelCharacter memberId={selectedMember.id} state="happy" size={79} reduceMotion /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.ink, fontSize: 18, fontWeight: '900' }}>{profile?.nickname || 'Player'}</Text>
            <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>В клубе с {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('ru-RU') : 'сегодня'}</Text>
            <Text style={{ color: COLORS.rose, fontSize: 10, fontWeight: '900', marginTop: 5 }}>Фокус: {selectedMember.shortName}</Text>
          </View>
          <Pressable onPress={() => { setNickname(profile?.nickname || 'Player'); setEditVisible(true); }} style={{ width: 36, height: 36, backgroundColor: COLORS.lavenderLight, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="pencil" color={COLORS.plum} size={16} /></Pressable>
        </View>
      </Card>

      <Card>
        <SectionTitle title="Статистика клуба" subtitle="Твой прогресс в цифрах" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <StatBox icon="trophy-outline" label="Уровень" value={level.level} />
          <StatBox icon="star-outline" label="Всего XP" value={club?.total_xp || 0} />
          <StatBox icon="checkmark-done-outline" label="Задания" value={club?.total_completed_quests || 0} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <StatBox icon="bag-handle-outline" label="Покупки" value={inventory.length} />
          <StatBox icon="heart-outline" label="Дружба · BP" value={bestBond} />
        </View>
        <View style={{ marginTop: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: COLORS.muted, fontSize: 10 }}>До следующего уровня</Text><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 10 }}>{level.current}/{level.needed} XP</Text></View>
        <ProgressBar value={level.percentage} color={COLORS.rose} height={8} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 13 }}>
          <Text style={{ color: COLORS.muted, fontSize: 10 }}>Club Coins</Text><Text style={{ color: '#A77B3E', fontWeight: '900', fontSize: 11 }}>◉ {club?.coins || 0}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <Text style={{ color: COLORS.muted, fontSize: 10 }}>Лучший прогресс дружбы</Text><Text style={{ color: COLORS.rose, fontWeight: '900', fontSize: 11 }}>♡ {bestBond} BP</Text>
        </View>
      </Card>

      <View style={{ gap: 8 }}>
        <SectionTitle title="Меню клуба" subtitle="Достижения, коллекция и настройки" />
        <MenuRow icon="trophy-outline" title="Достижения клуба" subtitle="Открытые награды и игровые цели" onPress={() => navigation.navigate('Achievements')} />
        <MenuRow icon="podium-outline" title="Мировой рейтинг" subtitle="Соревнуйся за место и уникальный недельный значок" onPress={() => navigation.navigate('Leaderboard')} />
        <MenuRow icon="bag-handle-outline" title="Инвентарь" subtitle={`${inventory.length} предметов`} onPress={() => navigation.navigate('Inventory')} />
        <MenuRow icon="settings-outline" title="Настройки" subtitle="Звук, анимации и напоминания" onPress={() => navigation.navigate('Settings')} />
      </View>

      <Card style={{ borderColor: '#E8D8D7' }}>
        <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>Данные игры</Text>
        <Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, marginTop: 4 }}>Профиль и игровой прогресс хранятся локально на устройстве. Аккаунт и облачная синхронизация не используются.</Text>
        <GameButton title="Сбросить игровой прогресс" variant="ghost" onPress={askReset} style={{ marginTop: 12, borderColor: '#E8C8CD' }} />
      </Card>
      <Text style={{ color: COLORS.muted, fontSize: 9, lineHeight: 14, textAlign: 'center' }}>After School Quest · Light Music Club · Учебный фанатский прототип</Text>

      <Modal visible={editVisible} transparent animationType="fade" onRequestClose={() => setEditVisible(false)}>
        <View style={{ flex: 1, justifyContent: 'center', backgroundColor: 'rgba(44,34,49,0.48)', padding: 20 }}>
          <Card padding={18}>
            <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>Изменить имя игрока</Text>
            <TextInput value={nickname} onChangeText={setNickname} maxLength={20} placeholder="Player" style={{ backgroundColor: '#F8F2EC', borderWidth: 1, borderColor: COLORS.line, borderRadius: 13, padding: 12, marginTop: 13, color: COLORS.ink }} />
            <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 5 }}>До 20 символов. Пустое имя будет заменено на Player.</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 15 }}><GameButton title="Отмена" variant="ghost" style={{ flex: 1 }} onPress={() => setEditVisible(false)} /><GameButton title="Сохранить" style={{ flex: 1 }} onPress={saveName} /></View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

function StatBox({ icon, label, value }) {
  return <View style={{ flex: 1, backgroundColor: '#F8F1EC', borderRadius: 13, padding: 9, alignItems: 'center' }}><Ionicons name={icon} size={17} color={COLORS.plum} /><Text style={{ color: COLORS.ink, fontSize: 18, fontWeight: '900', marginTop: 4 }}>{value}</Text><Text style={{ color: COLORS.muted, fontSize: 9 }}>{label}</Text></View>;
}
function MenuRow({ icon, title, subtitle, onPress }) {
  return <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: COLORS.paper, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 13 }}><View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.lavenderLight, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={19} color={COLORS.plum} /></View><View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 12 }}>{title}</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>{subtitle}</Text></View><Ionicons name="chevron-forward" size={17} color={COLORS.muted} /></Pressable>;
}
