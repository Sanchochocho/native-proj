import React, { useState } from 'react';
import * as Notifications from 'expo-notifications';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Icon, { IconText } from '../components/Icon';
import { LOOK, Meter, PageHeader, Panel, Spotlight, Tag } from '../components/ClubUi';
import { showDialog, showError } from '../components/GameDialog';
import { PopupButton, PopupModal } from '../components/Popup';
import PixelCharacter from '../components/PixelCharacter';
import { Screen, useUiSound } from '../components/ui';
import { INSTRUMENT_SOUNDS } from '../utils/characters';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getLevelProgress } from '../services/ProgressService';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const play = useUiSound();
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const members = useGameStore((s) => s.members);
  const inventory = useGameStore((s) => s.inventory);
  const achievements = useGameStore((s) => s.achievements);
  const settings = useGameStore((s) => s.settings);
  const changeNickname = useGameStore((s) => s.changeNickname);
  const resetProgress = useGameStore((s) => s.resetProgress);
  const [editVisible, setEditVisible] = useState(false);
  const [nickname, setNickname] = useState(profile?.nickname || 'Player');
  const member = MEMBERS.find((m) => m.id === profile?.selected_member_id) || MEMBERS[0];
  const level = getLevelProgress(club?.total_xp || 0);
  const bestBond = Math.max(0, ...members.map((m) => m.bond_points || 0));
  const heroes = members.filter((m) => m.is_unlocked === 1 || m.is_unlocked === true).length;
  const opened = achievements.filter((entry) => entry.unlockedAt).length;

  const saveName = async () => {
    setEditVisible(false);
    try { await changeNickname(nickname); } catch (e) { showError('Не удалось сменить имя', e); }
  };

  const askReset = () => showDialog({
    tone: 'danger', title: 'Сбросить весь прогресс?', message: 'Профиль, миссии, монеты, покупки и достижения будут удалены. Вернуть их не получится.',
    buttons: [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сбросить', style: 'destructive', onPress: async () => {
        try {
          await Notifications.cancelAllScheduledNotificationsAsync();
          await resetProgress();
        } catch (e) { showError('Не удалось сбросить прогресс', e); }
      } },
    ],
  });

  const tiles = [
    { route: 'Achievements', icon: 'trophy', title: 'Достижения', note: `Открыто ${opened} из ${achievements.length}`, color: '#FBE9BF', deep: '#B8873F' },
    { route: 'Leaderboard', icon: 'globe', title: 'Рейтинг', note: 'Клубы со всего мира', color: '#D9E8F5', deep: '#5F86AD' },
    { route: 'Inventory', icon: 'backpack', title: 'Инвентарь', note: `Предметов: ${inventory.length}`, color: '#DDF0E1', deep: '#5E9A6F' },
    { route: 'Settings', icon: 'faders', title: 'Настройки', note: 'Звук и анимации', color: '#EBDDF3', deep: '#8A6BA5' },
  ];

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / CARD" title="Мой клуб" subtitle="Твоя карта, награды и настройки." right={<Tag icon="coin" label={`${club?.coins || 0}`} />} />

      {/* Club member card */}
      <View style={{ borderRadius: 20, borderWidth: 3, borderBottomWidth: 8, borderColor: LOOK.darkDeep, backgroundColor: LOOK.dark, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: member.accent, paddingHorizontal: 14, paddingVertical: 6 }}>
          <Text style={{ color: LOOK.darkDeep, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 }}>КАРТА УЧАСТНИКА</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{['fx_note', 'fx_notes', 'fx_star'].map((name) => <Icon key={name} name={name} tint={LOOK.darkDeep} size={14} />)}</View>
        </View>
        <View style={{ flexDirection: 'row', gap: 14, padding: 14 }}>
          <View style={{ width: 112, height: 124, borderRadius: 14, borderWidth: 3, borderColor: LOOK.cream, backgroundColor: '#FFF3E4', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
            <Spotlight color={member.accent} size={150} />
            <PixelCharacter testID="profile-member" accessibilityLabel={member.name} memberId={member.id} size={108} reduceMotion={settings.reducedAnimations} accessories={inventory.filter((item) => item.is_equipped && item.equipped_member_id === member.id)} shadow lively onPress={() => play(INSTRUMENT_SOUNDS[member.id])} />
          </View>
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: LOOK.cream, fontSize: 22, fontWeight: '900' }}>{profile?.nickname || 'Player'}</Text>
                <Text style={{ color: LOOK.soft, fontSize: 12, marginTop: 2 }}>В клубе с {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('ru-RU') : 'сегодня'}</Text>
              </View>
              <Pressable testID="edit-name" accessibilityRole="button" accessibilityLabel="Изменить имя" hitSlop={8} onPress={() => { play('click'); setNickname(profile?.nickname || 'Player'); setEditVisible(true); }} style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 12, borderWidth: 2, borderColor: LOOK.gold, backgroundColor: pressed ? '#6B5478' : '#5C476A', alignItems: 'center', justifyContent: 'center' })}><Ionicons name="pencil" color={LOOK.gold} size={17} /></Pressable>
            </View>
            <IconText icon="star" size={16} style={{ color: LOOK.gold, fontSize: 13, fontWeight: '900' }}>В фокусе: {member.shortName}</IconText>
            <View style={{ gap: 5 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: LOOK.cream, fontSize: 13, fontWeight: '900' }}>Уровень {level.level}</Text>
                <Text style={{ color: LOOK.soft, fontSize: 12 }}>{level.current}/{level.needed} XP</Text>
              </View>
              <Meter value={level.percentage} color={LOOK.gold} track="#2F2339" border="#1E1626" />
            </View>
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat icon="clipboard" value={club?.total_completed_quests || 0} label="Миссии" color="#FBE0E6" />
        <Stat icon="star" value={club?.total_xp || 0} label="Всего XP" color="#FBE9BF" />
        <Stat icon="bow" value={`${heroes}/${MEMBERS.length}`} label="Героини" color="#DDF0E1" />
        <Stat icon="heart" value={bestBond} label="Дружба" color="#EBDDF3" />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
        {tiles.map((tile) => (
          <Pressable key={tile.route} testID={`menu-${tile.route}`} accessibilityRole="button" accessibilityLabel={tile.title} onPress={() => { play('click'); navigation.navigate(tile.route); }} style={({ pressed }) => ({ width: '48.4%', minHeight: 122, borderRadius: LOOK.radius, borderWidth: 2, borderBottomWidth: pressed ? 2 : 5, marginTop: pressed ? 3 : 0, borderColor: COLORS.plumDark, backgroundColor: tile.color, padding: 13, justifyContent: 'space-between', overflow: 'hidden' })}>
            <View pointerEvents="none" style={{ position: 'absolute', right: -24, top: -24, width: 96, height: 96, borderRadius: 48, backgroundColor: tile.deep, opacity: 0.16 }} />
            <Icon name={tile.icon} size={42} />
            <View>
              <Text style={{ color: COLORS.ink, fontSize: 16, fontWeight: '900' }}>{tile.title}</Text>
              <Text numberOfLines={1} style={{ color: LOOK.text, fontSize: 12, marginTop: 2 }}>{tile.note}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Panel title="Сохранение" icon="save" accent="#F3E6DA">
        <Text style={{ color: LOOK.text, fontSize: 13, lineHeight: 19 }}>Прогресс хранится только на этом телефоне. В интернет уходят лишь имя и XP, и только если ты вступишь в мировой рейтинг.</Text>
        <PopupButton testID="reset-progress" title="Сбросить прогресс" variant="quiet" onPress={askReset} style={{ marginTop: 13, borderColor: '#B9596A' }} />
      </Panel>
      <Text style={{ color: LOOK.text, fontSize: 11, lineHeight: 16, textAlign: 'center' }}>After School Quest · учебный фанатский прототип</Text>

      <PopupModal
        visible={editVisible}
        onClose={() => setEditVisible(false)}
        icon="pencil"
        tone="question"
        title="Как тебя зовут?"
        subtitle="До 20 символов. Без имени будешь Player."
        footer={(
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PopupButton title="Отмена" variant="quiet" style={{ flex: 1 }} onPress={() => setEditVisible(false)} />
            <PopupButton testID="save-name" title="Сохранить" style={{ flex: 1 }} onPress={saveName} />
          </View>
        )}
      >
        <TextInput testID="name-input" accessibilityLabel="Имя игрока" value={nickname} onChangeText={setNickname} maxLength={20} placeholder="Player" placeholderTextColor="#A797A5" onSubmitEditing={saveName} returnKeyType="done" style={{ backgroundColor: '#FFFDF8', borderWidth: 2, borderColor: COLORS.plumDark, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, marginTop: 14, color: COLORS.ink, fontSize: 17, fontWeight: '800', textAlign: 'center' }} />
      </PopupModal>
    </Screen>
  );
}

function Stat({ icon, value, label, color }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', borderRadius: 14, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: color, paddingVertical: 9, paddingHorizontal: 3 }}>
      <Icon name={icon} size={24} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.ink, fontSize: 18, fontWeight: '900', marginTop: 2 }}>{value}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: LOOK.text, fontSize: 11 }}>{label}</Text>
    </View>
  );
}
