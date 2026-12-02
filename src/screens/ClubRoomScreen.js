import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, ImageBackground, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import RoomAmbientEffects from '../components/RoomAmbientEffects';
import { GameButton, PixelPanel, Pill, ProgressBar, useUiSound } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getLevelProgress } from '../services/ProgressService';

const DIALOGUES = {
  yui: ['Давай сегодня сыграем что-нибудь весёлое!', 'После репетиции устроим чаепитие?', 'Я готова! Только где моя гитара?'],
  mio: ['Нужно немного потренироваться. Всё получится.', 'Не забывай делать перерывы между занятиями.', 'Я подобрала для нас новую партию.'],
  ritsu: ['Эй! Кто готов к громкой репетиции?', 'Сегодня будет отличный день!', 'Я придумала новое испытание!'],
  tsumugi: ['Я принесла чай и сладости ♡', 'Как насчёт немного отдохнуть вместе?', 'В клубе сегодня так уютно!'],
  azusa: ['Главное — заниматься регулярно.', 'Давайте сыграем ещё один раз!', 'Я подготовила упражнение для гитары.'],
};

const ROOM_ITEMS = {
  tea_set: require('../../assets/items/tea_set.png'),
  club_poster: require('../../assets/items/club_poster.png'),
  warm_lamp: require('../../assets/items/warm_lamp.png'),
  flower_pot: require('../../assets/items/flower_pot.png'),
  music_stand: require('../../assets/items/music_stand.png'),
  metronome: require('../../assets/items/metronome.png'),
};
const MEMBER_ITEMS = {
  pastel_ribbon: require('../../assets/items/pastel_ribbon.png'),
  star_hairpin: require('../../assets/items/star_hairpin.png'),
  music_badge: require('../../assets/items/music_badge.png'),
  pick_charm: require('../../assets/items/pick_charm.png'),
};

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getRoomPosition(slot) {
  if (slot === 'wall') return { left: '46%', top: '12%' };
  if (slot === 'table') return { left: '43%', bottom: '24%' };
  if (slot === 'floor') return { right: '5%', bottom: '9%' };
  return { left: '5%', bottom: '18%' };
}

export default function ClubRoomScreen() {
  const navigation = useNavigation();
  const { width, height } = useWindowDimensions();
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const members = useGameStore((s) => s.members);
  const inventory = useGameStore((s) => s.inventory);
  const quests = useGameStore((s) => s.quests);
  const settings = useGameStore((s) => s.settings);
  const playSound = useUiSound();
  const [selected, setSelected] = useState(profile?.selected_member_id || 'yui');
  const [reaction, setReaction] = useState('idle');
  const [dialogue, setDialogue] = useState('Нажми на участницу, чтобы пообщаться.');

  useEffect(() => {
    if (profile?.selected_member_id) setSelected(profile.selected_member_id);
  }, [profile?.selected_member_id]);

  const progress = getLevelProgress(club?.total_xp || 0);
  const todayQuest = quests.find((quest) => quest.quest_type === 'daily' && quest.local_date === localDateKey() && quest.status === 'active');
  const unlockedMembers = members.filter((member) => member.is_unlocked === 1 || member.is_unlocked === true);
  const selectedMember = members.find((member) => member.id === selected && (member.is_unlocked === 1 || member.is_unlocked === true))
    || unlockedMembers[0] || members[0];
  const roomDecor = useMemo(() => inventory.filter((item) => item.is_equipped && item.target_type === 'room'), [inventory]);
  const wornItems = useMemo(() => inventory.filter((item) => item.is_equipped && item.target_type === 'member'), [inventory]);

  // Keep the room compact on shorter phones (the original spec starts at 360×640 dp).
  const stageHeight = Math.max(184, Math.min(width / 1.62, height * 0.33));
  const characterSize = Math.max(54, Math.min(90, stageHeight * 0.34));

  const talkToMember = (member, isUnlocked) => {
    if (!isUnlocked) {
      Alert.alert('Пока закрыто', `${member.shortName} присоединится к клубу на ${member.unlockLevel} уровне. Выполняй миссии и играй в аркаде, чтобы повысить уровень.`);
      return;
    }
    playSound('click');
    setSelected(member.id);
    setReaction('happy');
    const lines = DIALOGUES[member.id] || DIALOGUES.yui;
    setDialogue(lines[Math.floor(Math.random() * lines.length)]);
    setTimeout(() => setReaction('idle'), 1100);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COLORS.bg }}>
    <View style={{ flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: 12, paddingTop: 5, gap: 9 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>AFTER SCHOOL QUEST</Text>
          <Text numberOfLines={1} style={{ color: COLORS.ink, fontSize: 21, fontWeight: '900', marginTop: 1 }}>Привет, {profile?.nickname || 'Player'}!</Text>
          <Text style={{ color: COLORS.muted, fontSize: 10 }}>Сегодня в клубе тебя ждут ♡</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 5 }}>
          <Pill label={`КЛУБ · УР. ${progress.level}`} color={COLORS.plum} textColor="#FFF" />
          <Pressable onPress={() => navigation.navigate('Settings')} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: COLORS.goldLight, borderWidth: 1, borderColor: '#D9B975', borderRadius: 3 }}>
            <Ionicons name="sparkles" color="#9A7135" size={13} />
            <Text style={{ color: '#8C682F', fontSize: 12, fontWeight: '900' }}>{club?.coins || 0}</Text>
            <Ionicons name="settings-outline" size={15} color={COLORS.plum} style={{ marginLeft: 4 }} />
          </Pressable>
        </View>
      </View>

      <PixelPanel padding={8} style={{ gap: 5 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: COLORS.ink, fontSize: 10, fontWeight: '900' }}>♫ РЕПУТАЦИЯ КЛУБА</Text>
          <Text style={{ color: COLORS.plum, fontSize: 10, fontWeight: '900' }}>{progress.total} / {progress.nextThreshold} XP</Text>
        </View>
        <ProgressBar value={progress.percentage} color={COLORS.rose} height={10} track="#E6DAD5" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: COLORS.muted, fontSize: 9 }}>Уровень {progress.level}</Text>
          <Text style={{ color: COLORS.muted, fontSize: 9 }}>{Math.max(0, progress.nextThreshold - progress.total)} XP до нового уровня</Text>
        </View>
      </PixelPanel>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 1 }}>
        <View>
          <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>Клубная комната</Text>
          <Text style={{ color: COLORS.muted, fontSize: 10 }}>Твоя маленькая музыкальная база</Text>
        </View>
        <Pill label={`${unlockedMembers.length}/5 ГЕРОЕВ`} color={COLORS.mintLight} textColor="#4D7557" />
      </View>

      <View style={{ borderWidth: 3, borderColor: '#4C394D', borderRadius: 3, overflow: 'hidden', backgroundColor: '#D9B6A9', height: stageHeight }}>
        <ImageBackground source={require('../../assets/room/clubroom_bg.png')} resizeMode="stretch" style={{ width: '100%', height: '100%' }}>
          <View style={{ position: 'absolute', left: 7, top: 7, zIndex: 5, backgroundColor: '#4A354D', borderWidth: 1, borderColor: '#241D29', paddingHorizontal: 7, paddingVertical: 4 }}>
            <Text style={{ color: '#FFF4DF', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>LIGHT MUSIC CLUB</Text>
          </View>
          <RoomAmbientEffects reduceMotion={settings.reducedAnimations} />
          {roomDecor.map((item) => ROOM_ITEMS[item.asset_key] ? (
            <Image key={item.item_id} source={ROOM_ITEMS[item.asset_key]} style={[{ position: 'absolute', width: 38, height: 38 }, getRoomPosition(item.slot)]} resizeMode="contain" fadeDuration={0} />
          ) : null)}
          {MEMBERS.map((member, index) => {
            const data = members.find((row) => row.id === member.id);
            const isUnlocked = data?.is_unlocked === 1 || data?.is_unlocked === true;
            const active = selectedMember?.id === member.id;
            const memberItems = wornItems.filter((item) => item.equipped_member_id === member.id);
            const left = `${index * 20}%`;
            return (
              <Pressable
                key={member.id}
                onPress={() => talkToMember(member, isUnlocked)}
                style={{ position: 'absolute', left, bottom: 3, width: '20%', alignItems: 'center', justifyContent: 'flex-end', minHeight: characterSize + 23 }}
              >
                <View style={{ width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                  <PixelCharacter memberId={member.id} state={active && reaction !== 'idle' ? reaction : 'idle'} size={characterSize} reduceMotion={settings.reducedAnimations} style={{ opacity: isUnlocked ? 1 : 0.18 }} />
                  {!isUnlocked ? (
                    <View style={{ position: 'absolute', top: '34%', backgroundColor: '#4B3A4B', borderWidth: 2, borderColor: '#FFF0D8', padding: 4 }}>
                      <Ionicons name="lock-closed" size={14} color="#FFF0D8" />
                    </View>
                  ) : memberItems.length > 0 ? (
                    <View style={{ position: 'absolute', top: 0, right: 0, flexDirection: 'row' }}>
                      {memberItems.slice(0, 2).map((item) => MEMBER_ITEMS[item.asset_key] ? <Image key={item.item_id} source={MEMBER_ITEMS[item.asset_key]} style={{ width: 17, height: 17 }} resizeMode="contain" /> : null)}
                    </View>
                  ) : null}
                </View>
                <View style={{ backgroundColor: active && isUnlocked ? '#F5D7E1' : '#FFF8EC', borderColor: active && isUnlocked ? '#7B526E' : '#9D7D77', borderWidth: 1, paddingHorizontal: 4, paddingVertical: 2, minWidth: 35, alignItems: 'center' }}>
                  <Text style={{ color: '#48384C', fontSize: 8, fontWeight: '900' }}>{isUnlocked ? member.shortName : '???'}</Text>
                </View>
              </Pressable>
            );
          })}
          {selectedMember ? (
            <View pointerEvents="none" style={{ position: 'absolute', right: 7, top: 7, maxWidth: '48%', backgroundColor: '#FFF7E9', borderColor: '#5A435C', borderWidth: 2, paddingHorizontal: 7, paddingVertical: 5 }}>
              <Text style={{ color: '#4C3B50', fontSize: 8, fontWeight: '800' }} numberOfLines={2}>{dialogue}</Text>
            </View>
          ) : null}
        </ImageBackground>
      </View>

      {selectedMember ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: '#FFF9EF', padding: 7, borderRadius: 3 }}>
          <PixelCharacter memberId={selectedMember.id} state={reaction === 'practice' ? 'practice' : 'happy'} size={48} reduceMotion={settings.reducedAnimations} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{selectedMember.name}</Text>
            <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 2 }}>{selectedMember.instrument} · {selectedMember.bond_points} Bond</Text>
            <Text style={{ color: COLORS.plum, fontSize: 9, marginTop: 2 }} numberOfLines={1}>{dialogue}</Text>
          </View>
          <View style={{ gap: 4 }}>
            <Pressable onPress={() => {
              const instrumentSound = selectedMember.id === 'ritsu' ? 'drums' : selectedMember.id === 'tsumugi' ? 'keys' : 'guitar';
              setReaction('practice');
              setDialogue('Репетиция началась! Держим общий ритм ♫');
              playSound(instrumentSound);
              setTimeout(() => setReaction('idle'), 1800);
            }} style={{ paddingHorizontal: 8, paddingVertical: 6, backgroundColor: COLORS.mintLight, borderWidth: 1, borderColor: '#77947E' }}>
              <Text style={{ color: '#456B4D', fontWeight: '900', fontSize: 8 }}>РЕПЕТИЦИЯ</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('MemberDetails', { memberId: selectedMember.id })} style={{ paddingHorizontal: 8, paddingVertical: 6, backgroundColor: COLORS.roseLight, borderWidth: 1, borderColor: '#C17C91' }}>
              <Text style={{ color: COLORS.plum, fontWeight: '900', fontSize: 8 }}>ПРОФИЛЬ</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 7 }}>
        <GameButton title="МИССИИ" icon="✦" variant="pixel" compact style={{ flex: 1 }} onPress={() => navigation.navigate('Missions')} />
        <GameButton title="АРКАДА" icon="♫" variant="pixel" compact style={{ flex: 1 }} onPress={() => navigation.navigate('Arcade')} />
        <GameButton title="МАГАЗИН" icon="★" variant="pixel" compact style={{ flex: 1 }} onPress={() => navigation.navigate('Shop')} />
      </View>
      {todayQuest ? (
        <Pressable onPress={() => navigation.navigate('Missions')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#EDE4F2', borderWidth: 1, borderColor: '#B7A2C3', borderRadius: 3 }}>
          <Ionicons name="document-text-outline" size={17} color={COLORS.plum} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900' }}>МИССИЯ ДНЯ</Text>
            <Text style={{ color: COLORS.ink, fontSize: 9 }} numberOfLines={1}>{todayQuest.title}</Text>
          </View>
          <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900' }}>+{todayQuest.reward_xp} XP →</Text>
        </Pressable>
      ) : (
        <Text style={{ color: COLORS.muted, fontSize: 9, textAlign: 'center' }}>На сегодня все миссии выполнены. Можно сыграть в аркаде!</Text>
      )}
    </View>
    </SafeAreaView>
  );
}
