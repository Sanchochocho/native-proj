import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon, { IconText } from '../components/Icon';
import { FloatingNotes } from '../arcade/ArcadeFx';
import { LOOK, Meter, NeedMeters, PageHeader, Panel, Spotlight, Tag } from '../components/ClubUi';
import { showDialog, showError } from '../components/GameDialog';
import PixelCharacter from '../components/PixelCharacter';
import { PopupButton } from '../components/Popup';
import { Screen, useUiSound } from '../components/ui';
import { INSTRUMENT_ICONS, INSTRUMENT_SOUNDS, pickLine } from '../utils/characters';
import { COLORS, MEMBERS } from '../utils/constants';
import { getItemImage } from '../utils/itemImages';
import { useGameStore } from '../store/gameStore';
import { BOND_RANKS, getBondRank } from '../services/ProgressService';

const POSES = [{ id: 'idle', label: 'Отдыхает' }, { id: 'practice', label: 'Играет' }, { id: 'happy', label: 'Радуется' }];
const SLOTS = [{ id: 'hair', label: 'Причёска' }, { id: 'accessory', label: 'Значок' }, { id: 'neck', label: 'Подвеска' }];
const isOpen = (row) => row?.is_unlocked === 1 || row?.is_unlocked === true;

export default function MemberDetailsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const play = useUiSound();
  const member = MEMBERS.find((m) => m.id === route.params?.memberId) || MEMBERS[0];
  const members = useGameStore((s) => s.members);
  const profile = useGameStore((s) => s.profile);
  const inventory = useGameStore((s) => s.inventory);
  const careStates = useGameStore((s) => s.care);
  const chooseDefault = useGameStore((s) => s.chooseDefaultMember);
  const settings = useGameStore((s) => s.settings);
  const [pose, setPose] = useState('idle');
  const [line, setLine] = useState('Нажми на меня!');
  const data = members.find((m) => m.id === member.id) || { bond_points: 0 };
  const care = careStates?.find((entry) => entry.member_id === member.id);
  const worn = inventory.filter((item) => item.is_equipped && item.equipped_member_id === member.id);
  const isDefault = profile?.selected_member_id === member.id;
  const rank = getBondRank(data.bond_points);
  const progress = rank.next ? ((data.bond_points - rank.from) / (rank.next - rank.from)) * 100 : 100;

  const setDefault = async () => {
    try {
      await chooseDefault(member.id);
      showDialog({ tone: 'success', memberId: member.id, title: `${member.shortName} в фокусе!`, message: 'Теперь дружба за миссии достаётся ей.' });
    } catch (e) { showError('Не удалось выбрать героиню', e); }
  };

  if (!isOpen(data)) {
    return (
      <Screen>
        <PageHeader eyebrow="LIGHT MUSIC CLUB / ???" title="Героиня закрыта" onBack={() => navigation.goBack()} />
        <View style={{ borderRadius: 20, borderWidth: 3, borderBottomWidth: 8, borderColor: LOOK.darkDeep, backgroundColor: LOOK.dark, alignItems: 'center', padding: 20, overflow: 'hidden' }}>
          <Spotlight color="#B9A3D6" size={300} />
          <PixelCharacter memberId={member.id} size={190} silhouette shadow reduceMotion={settings.reducedAnimations} />
          <Text style={{ color: LOOK.cream, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 12 }}>Она ещё не в клубе. Выполняй миссии, копи монеты и лови её сигнал в Радио клуба.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / PROFILE" title={member.name} onBack={() => navigation.goBack()} />

      <View style={{ borderRadius: 20, borderWidth: 3, borderBottomWidth: 8, borderColor: LOOK.darkDeep, backgroundColor: LOOK.dark, overflow: 'hidden' }}>
        <View style={{ height: 290, alignItems: 'center', justifyContent: 'flex-end' }}>
          <Spotlight color={member.accent} size={330} />
          <FloatingNotes reduceMotion={settings.reducedAnimations} />
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 44, backgroundColor: member.accent, opacity: 0.55 }} />
          <View style={{ position: 'absolute', top: 12, left: 14, right: 14, alignItems: 'center' }}>
            <View style={{ maxWidth: 280, borderRadius: 14, borderWidth: 2, borderColor: LOOK.darkDeep, backgroundColor: LOOK.cream, paddingHorizontal: 13, paddingVertical: 8 }}>
              <Text testID="member-line" style={{ color: COLORS.plumDark, fontSize: 14, lineHeight: 19, fontWeight: '800', textAlign: 'center' }}>{line}</Text>
            </View>
            <View style={{ borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: LOOK.cream, marginTop: -2 }} />
          </View>
          <PixelCharacter
            testID="member-hero" accessibilityLabel={`Поговорить: ${member.name}`} memberId={member.id} size={204} state={pose}
            reduceMotion={settings.reducedAnimations} accessories={worn} shadow lively style={{ marginBottom: 8 }}
            onPress={() => { play(INSTRUMENT_SOUNDS[member.id]); setLine((current) => pickLine(member.id, current)); }}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 7, padding: 11, backgroundColor: LOOK.darkDeep }}>
          {POSES.map((entry) => (
            <Pressable key={entry.id} testID={`pose-${entry.id}`} accessibilityRole="button" accessibilityState={{ selected: pose === entry.id }} onPress={() => { play('click'); setPose(entry.id); }} style={{ flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: 2, borderColor: pose === entry.id ? LOOK.gold : '#5C476A', backgroundColor: pose === entry.id ? LOOK.gold : LOOK.dark }}>
              <Text style={{ color: pose === entry.id ? '#3A2C42' : LOOK.soft, fontSize: 13, fontWeight: '900' }}>{entry.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Panel title={member.instrument} icon={INSTRUMENT_ICONS[member.id]} accent={`${member.accent}66`} right={isDefault ? <Tag icon="star" label="В фокусе" color="#FBE0E6" textColor="#93375A" /> : null}>
        <Text style={{ color: COLORS.ink, fontSize: 14, lineHeight: 21 }}>{member.description}</Text>
        {isDefault ? null : <PopupButton testID="make-focus" title="Взять в фокус" onPress={() => { setDefault(); }} style={{ marginTop: 13 }} />}
      </Panel>

      <Panel title="Дружба" icon="hearts" accent="#FBE0E6" right={<IconText icon="heart" size={17} style={{ color: '#93375A', fontSize: 14, fontWeight: '900' }}>{data.bond_points}</IconText>}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          {BOND_RANKS.map((entry) => {
            const reached = data.bond_points >= entry.from;
            const current = entry.title === rank.title;
            return (
              <View key={entry.title} style={{ width: '24%', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: current ? 3 : 2, borderColor: reached ? '#93375A' : '#C9BAC6', backgroundColor: reached ? '#F5B7C8' : '#F1E9EE', alignItems: 'center', justifyContent: 'center' }}><Icon name={reached ? 'heart' : 'heart_empty'} size={25} /></View>
                <Text style={{ color: current ? '#93375A' : LOOK.text, fontSize: 11, lineHeight: 14, fontWeight: current ? '900' : '600', textAlign: 'center' }}>{entry.title}</Text>
              </View>
            );
          })}
        </View>
        <Meter value={progress} color="#DF7F9A" height={14} />
        <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '800', marginTop: 8 }}>{rank.next ? `До следующего ранга: ${rank.next - data.bond_points}` : 'Вы лучшие друзья!'}</Text>
        <Text style={{ color: LOOK.text, fontSize: 12, lineHeight: 18, marginTop: 4 }}>+5 за каждую миссию, пока она в фокусе, и +3 за игру вместе в клубе.</Text>
      </Panel>

      {care ? (
        <Panel title="Самочувствие" icon="cake" accent="#FBE9BF">
          <NeedMeters care={care} />
          <PopupButton title="Позаботиться в клубе" variant="quiet" onPress={() => navigation.navigate('MainTabs', { screen: 'ClubRoom' })} style={{ marginTop: 14 }} />
        </Panel>
      ) : null}

      <Panel title="Образ" icon="bow" accent="#EBDDF3">
        <View style={{ flexDirection: 'row', gap: 9 }}>
          {SLOTS.map((slot) => {
            const item = worn.find((entry) => entry.slot === slot.id);
            return (
              <Pressable key={slot.id} testID={`slot-${slot.id}`} accessibilityRole="button" accessibilityLabel={`${slot.label}: ${item?.name || 'пусто'}`} onPress={() => { play('click'); navigation.navigate('Inventory'); }} style={({ pressed }) => ({ flex: 1, alignItems: 'center', borderRadius: 14, borderWidth: 2, borderStyle: item ? 'solid' : 'dashed', borderColor: item ? '#8A6BA5' : '#B9A8BC', backgroundColor: pressed ? '#F1E6F6' : item ? '#FAF4FD' : 'transparent', paddingVertical: 10, paddingHorizontal: 5, gap: 5 })}>
                {item ? <Image source={getItemImage(item.asset_key)} style={{ width: 46, height: 46 }} resizeMode="contain" fadeDuration={0} /> : <Text style={{ color: '#A08DA6', fontSize: 30, lineHeight: 46, fontWeight: '900' }}>+</Text>}
                <Text numberOfLines={2} style={{ color: item ? COLORS.ink : LOOK.text, fontSize: 11, lineHeight: 14, fontWeight: '800', textAlign: 'center', minHeight: 28 }}>{item?.name || slot.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Panel>
    </Screen>
  );
}
