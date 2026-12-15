import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, ImageBackground, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import RoomAmbientEffects from '../components/RoomAmbientEffects';
import { useHoldMissionToasts } from '../components/MissionToast';
import { GameButton, PixelPanel, Pill, ProgressBar, useUiSound } from '../components/ui';
import { CARE_FOODS, COLORS, MEMBERS, MOOD_GAMES_PER_DAY } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getLevelProgress } from '../services/ProgressService';
import { isOpen } from '../quests/catalog';
import { useNow } from '../quests/useQuestClock';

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
const CLASSIC_ROOM_BACKGROUND = require('../../assets/room/clubroom_bg.png');
const ROOM_BACKGROUNDS = {
  spring_room_bg: require('../../assets/room/spring_room_bg.png'),
  evening_room_bg: require('../../assets/room/evening_room_bg.png'),
  autumn_room_bg: require('../../assets/room/autumn_room_bg.png'),
};
function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getRoomPosition(slot, index = 0) {
  if (slot === 'wall') return { left: `${44 + index * 8}%`, top: '12%' };
  if (slot === 'table') return { left: `${39 + index * 11}%`, bottom: '23%' };
  if (slot === 'floor') return { right: `${5 + index * 8}%`, bottom: '8%' };
  return { left: `${5 + index * 9}%`, bottom: '18%' };
}

function careStatus(care) {
  if (!care) return 'Проверяем состояние клуба…';
  if (care.hunger < 30) return 'Проголодалась';
  if (care.energy < 30) return 'Устала';
  if (care.mood < 30) return 'Скучает';
  if (care.hunger >= 65 && care.energy >= 65 && care.mood >= 65) return 'Всё отлично';
  return 'Всё спокойно';
}

function careAlertIcon(care) {
  if (!care) return null;
  if (care.hunger < 40) return '🍙';
  if (care.energy < 40) return '💤';
  if (care.mood < 40) return '💬';
  return null;
}

export default function ClubRoomScreen() {
  const navigation = useNavigation();
  const { width, height } = useWindowDimensions();
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const members = useGameStore((s) => s.members);
  const inventory = useGameStore((s) => s.inventory);
  const quests = useGameStore((s) => s.quests);
  const careStates = useGameStore((s) => s.care);
  const foodStock = useGameStore((s) => s.foodStock);
  const dailyCheckinClaimed = useGameStore((s) => s.dailyCheckinClaimed);
  const careForMember = useGameStore((s) => s.careForMember);
  const claimDailyClubVisit = useGameStore((s) => s.claimDailyClubVisit);
  const equipRoomItem = useGameStore((s) => s.equipItem);
  const unequipRoomItem = useGameStore((s) => s.unequipItem);
  const refreshCare = useGameStore((s) => s.refreshCare);
  const busy = useGameStore((s) => s.busy);
  const settings = useGameStore((s) => s.settings);
  const playSound = useUiSound();
  const [selected, setSelected] = useState(profile?.selected_member_id || 'yui');
  const [reaction, setReaction] = useState('idle');
  const [dialogue, setDialogue] = useState('Нажми на участницу, чтобы пообщаться.');
  const [backgroundPickerVisible, setBackgroundPickerVisible] = useState(false);
  useHoldMissionToasts(backgroundPickerVisible);
  const now = useNow();

  useEffect(() => {
    if (profile?.selected_member_id) setSelected(profile.selected_member_id);
  }, [profile?.selected_member_id]);

  useFocusEffect(useCallback(() => {
    refreshCare().catch(() => {});
    const timer = setInterval(() => refreshCare().catch(() => {}), 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refreshCare]));

  const progress = getLevelProgress(club?.total_xp || 0);
  // Daily missions first, then weekly ones.
  const openQuests = quests.filter((quest) => isOpen(quest, now));
  const nextQuest = openQuests.find((quest) => quest.quest_type === 'daily') || openQuests[0];
  const unlockedMembers = members.filter((member) => member.is_unlocked === 1 || member.is_unlocked === true);
  const selectedMember = members.find((member) => member.id === selected && (member.is_unlocked === 1 || member.is_unlocked === true))
    || unlockedMembers[0] || members[0];
  const selectedCare = careStates.find((entry) => entry.member_id === selectedMember?.id);
  const moodGamesPlayedToday = selectedCare?.mood_games_date === localDateKey() ? selectedCare.mood_games_played : 0;
  const moodGamesLeft = Math.max(0, MOOD_GAMES_PER_DAY - moodGamesPlayedToday);
  const activeBackground = inventory.find((item) => item.is_equipped && item.target_type === 'room' && item.slot === 'background');
  const activeBackgroundSource = ROOM_BACKGROUNDS[activeBackground?.asset_key] || CLASSIC_ROOM_BACKGROUND;
  const ownedBackgrounds = inventory.filter((item) => item.target_type === 'room' && item.slot === 'background');
  const roomDecor = useMemo(() => inventory.filter((item) => item.is_equipped && item.target_type === 'room' && item.slot !== 'background'), [inventory]);
  const wornItems = useMemo(() => inventory.filter((item) => item.is_equipped && item.target_type === 'member'), [inventory]);

  // Keep the room compact on shorter phones (the original spec starts at 360×640 dp).
  const stageHeight = Math.max(184, Math.min(width / 1.62, height * 0.33));
  const characterSize = Math.max(54, Math.min(90, stageHeight * 0.34));

  const talkToMember = (member, isUnlocked) => {
    if (!isUnlocked) {
      Alert.alert('Пока закрыто', `${member.shortName} может выпасть из Радио клуба. Выполняй задания, копи монеты и пробуй крутки.`, [
        { text: 'Позже', style: 'cancel' },
        { text: 'Крутить радио', onPress: () => navigation.navigate('Members') },
      ]);
      return;
    }
    playSound('click');
    setSelected(member.id);
    setReaction('happy');
    const lines = DIALOGUES[member.id] || DIALOGUES.yui;
    setDialogue(lines[Math.floor(Math.random() * lines.length)]);
    setTimeout(() => setReaction('idle'), 1100);
  };

  const handleCare = async (action, foodId = null) => {
    if (!selectedMember) return;
    try {
      const result = await careForMember(selectedMember.id, action, foodId);
      setReaction(action === 'play' ? 'practice' : 'happy');
      setDialogue(result.newlyUnlocked?.length ? `${result.message} Открыто новое достижение!` : result.message);
      playSound(action === 'feed' ? 'coin' : 'success');
      setTimeout(() => setReaction('idle'), 1400);
    } catch (error) {
      Alert.alert('Пока не получается', error.message || 'Попробуй ещё раз.');
    }
  };

  const handleClubVisit = async () => {
    try {
      const result = await claimDailyClubVisit();
      setDialogue(`Рада, что ты заглянула! +${result.coins} монет и немного хорошего настроения всему клубу.`);
      setReaction('happy');
      playSound('coin');
      setTimeout(() => setReaction('idle'), 1500);
    } catch (error) {
      Alert.alert('Клуб уже тебя видел', error.message || 'Попробуй снова завтра.');
    }
  };

  const selectBackground = async (item) => {
    try {
      if (item && item.item_id !== activeBackground?.item_id) await equipRoomItem(item.item_id, null);
      if (!item && activeBackground) await unequipRoomItem(activeBackground.item_id);
      setBackgroundPickerVisible(false);
      playSound('success');
    } catch (error) {
      Alert.alert('Не удалось сменить фон', error.message || 'Попробуй ещё раз.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COLORS.bg }}>
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 5, paddingBottom: 14, gap: 9 }} showsVerticalScrollIndicator={false}>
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

      {dailyCheckinClaimed ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.mintLight, borderWidth: 1, borderColor: '#88A78E', paddingHorizontal: 10, paddingVertical: 8 }}>
          <Text style={{ color: '#456B4D', fontSize: 10, fontWeight: '900' }}>Ты уже заглянула в клуб сегодня ♡</Text>
          <Pill label="+5 МОНЕТ" color="#FFF8E9" textColor="#8C682F" />
        </View>
      ) : (
        <GameButton title="ЗАГЛЯНУТЬ В КЛУБ · +5 МОНЕТ" icon="♡" variant="gold" compact disabled={busy} loading={busy} onPress={handleClubVisit} />
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 1 }}>
        <View>
          <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>Клубная комната</Text>
          <Text style={{ color: COLORS.muted, fontSize: 10 }}>Твоя маленькая музыкальная база</Text>
        </View>
        <Pill label={`${unlockedMembers.length}/5 ГЕРОЕВ`} color={COLORS.mintLight} textColor="#4D7557" />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -4, paddingHorizontal: 2 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: COLORS.muted, fontSize: 9, fontWeight: '800' }}>ФОН · {activeBackground?.name || 'Классическая комната'}</Text>
        <GameButton title="Сменить фон" variant="ghost" compact disabled={busy} onPress={() => setBackgroundPickerVisible(true)} />
      </View>

      <View style={{ borderWidth: 3, borderColor: '#4C394D', borderRadius: 3, overflow: 'hidden', backgroundColor: '#D9B6A9', height: stageHeight }}>
        <ImageBackground source={activeBackgroundSource} resizeMode="stretch" style={{ width: '100%', height: '100%' }}>
          <View style={{ position: 'absolute', left: 7, top: 7, zIndex: 5, backgroundColor: '#4A354D', borderWidth: 1, borderColor: '#241D29', paddingHorizontal: 7, paddingVertical: 4 }}>
            <Text style={{ color: '#FFF4DF', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>LIGHT MUSIC CLUB</Text>
          </View>
          <RoomAmbientEffects reduceMotion={settings.reducedAnimations} />
          {roomDecor.map((item) => {
            const slotIndex = roomDecor.filter((other) => other.slot === item.slot).findIndex((other) => other.item_id === item.item_id);
            return ROOM_ITEMS[item.asset_key] ? <Image key={item.item_id} source={ROOM_ITEMS[item.asset_key]} style={[{ position: 'absolute', width: 38, height: 38 }, getRoomPosition(item.slot, slotIndex)]} resizeMode="contain" fadeDuration={0} /> : null;
          })}
          {MEMBERS.map((member, index) => {
            const data = members.find((row) => row.id === member.id);
            const memberCare = careStates.find((row) => row.member_id === member.id);
            const careIcon = careAlertIcon(memberCare);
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
                  <PixelCharacter memberId={member.id} state={active && reaction !== 'idle' ? reaction : 'idle'} size={characterSize} reduceMotion={settings.reducedAnimations} accessories={memberItems} style={{ opacity: isUnlocked ? 1 : 0.18 }} />
                  {!isUnlocked ? (
                    <View style={{ position: 'absolute', top: '34%', backgroundColor: '#4B3A4B', borderWidth: 2, borderColor: '#FFF0D8', padding: 4 }}>
                      <Ionicons name="lock-closed" size={14} color="#FFF0D8" />
                    </View>
                  ) : null}
                  {isUnlocked && careIcon ? <View style={{ position: 'absolute', top: 1, left: 1, width: 23, height: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF8E9', borderWidth: 1, borderColor: COLORS.danger, borderRadius: 12 }}><Text style={{ fontSize: 13 }}>{careIcon}</Text></View> : null}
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

      <Modal visible={backgroundPickerVisible} transparent animationType="fade" onRequestClose={() => !busy && setBackgroundPickerVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(44,34,49,0.66)', justifyContent: 'center', padding: 16 }}>
          <PixelPanel dark padding={13} style={{ maxHeight: '82%', gap: 10 }}>
            <View>
              <Text style={{ color: '#FFF8EF', fontSize: 17, fontWeight: '900' }}>Фон клубной комнаты</Text>
              <Text style={{ color: '#E0D4E4', fontSize: 10, lineHeight: 15, marginTop: 3 }}>Выбирай любой купленный вариант. Исходная комната бесплатна.</Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 9 }}>
              {[
                { id: 'classic', name: 'Классическая комната', source: CLASSIC_ROOM_BACKGROUND, item: null },
                ...ownedBackgrounds.map((item) => ({ id: item.item_id, name: item.name, source: ROOM_BACKGROUNDS[item.asset_key], item })),
              ].map((option) => {
                const selectedBackground = option.item ? activeBackground?.item_id === option.item.item_id : !activeBackground;
                return (
                  <Pressable key={option.id} disabled={busy} onPress={() => selectBackground(option.item)} style={{ width: '48.5%', borderWidth: selectedBackground ? 2 : 1, borderColor: selectedBackground ? COLORS.gold : '#8B7690', backgroundColor: '#FFF9EF', padding: 4, opacity: busy ? 0.65 : 1 }}>
                    <ImageBackground source={option.source} resizeMode="stretch" style={{ height: 76, width: '100%', justifyContent: 'flex-start', alignItems: 'flex-end' }}>
                      {selectedBackground ? <View style={{ backgroundColor: '#4D7658', paddingHorizontal: 5, paddingVertical: 3, margin: 4 }}><Text style={{ color: '#FFFFFF', fontSize: 7, fontWeight: '900' }}>АКТИВЕН</Text></View> : null}
                    </ImageBackground>
                    <Text numberOfLines={2} style={{ color: COLORS.ink, fontSize: 9, lineHeight: 12, fontWeight: '900', minHeight: 24, marginTop: 4 }}>{option.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              <GameButton title="В магазин" variant="gold" compact style={{ flex: 1 }} onPress={() => { setBackgroundPickerVisible(false); navigation.navigate('Shop'); }} />
              <GameButton title="Закрыть" variant="ghost" compact style={{ flex: 1 }} disabled={busy} onPress={() => setBackgroundPickerVisible(false)} />
            </View>
          </PixelPanel>
        </View>
      </Modal>

      {selectedMember && selectedCare ? (
        <PixelPanel padding={9} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, paddingRight: 7 }}>
              <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>Забота о {selectedMember.shortName}</Text>
              <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 2 }}>Потребности постепенно снижаются</Text>
            </View>
            <Pill label={careStatus(selectedCare).toUpperCase()} color={careStatus(selectedCare) === 'Всё отлично' ? COLORS.mintLight : selectedCare.hunger < 30 || selectedCare.energy < 30 || selectedCare.mood < 30 ? '#F7E1DF' : COLORS.goldLight} textColor={COLORS.plum} />
          </View>
          {[
            { key: 'hunger', label: 'СЫТОСТЬ', icon: '🍙', color: COLORS.gold },
            { key: 'energy', label: 'ЭНЕРГИЯ', icon: '⚡', color: COLORS.blue },
            { key: 'mood', label: 'НАСТРОЕНИЕ', icon: '♡', color: COLORS.rose },
          ].map((need) => (
            <View key={need.key} style={{ gap: 3 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: COLORS.muted, fontSize: 8, fontWeight: '900' }}>{need.icon} {need.label}</Text>
                <Text style={{ color: COLORS.plum, fontSize: 8, fontWeight: '900' }}>{selectedCare[need.key]}%</Text>
              </View>
              <ProgressBar value={selectedCare[need.key]} color={need.color} height={7} />
            </View>
          ))}
          <View style={{ gap: 5, marginTop: 2 }}>
            <Text style={{ color: COLORS.muted, fontSize: 8, fontWeight: '900' }}>ЕДА В ЗАПАСЕ — ВЫБЕРИ, ЧЕМ УГОСТИТЬ</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {CARE_FOODS.map((food) => {
                const quantity = foodStock.find((entry) => entry.food_id === food.id)?.quantity || 0;
                const canFeed = selectedCare.last_fed_date !== localDateKey() && quantity > 0;
                return (
                  <Pressable key={food.id} disabled={busy || !canFeed} onPress={() => handleCare('feed', food.id)} style={{ flex: 1, minHeight: 55, alignItems: 'center', justifyContent: 'center', padding: 4, backgroundColor: canFeed ? '#F8EED7' : '#E5DFDB', borderWidth: 1, borderColor: canFeed ? '#B58A45' : '#C8BFC0', opacity: busy ? 0.6 : 1 }}>
                    <Text style={{ fontSize: 18 }}>{food.icon} ×{quantity}</Text>
                    <Text numberOfLines={1} style={{ color: COLORS.ink, fontSize: 8, fontWeight: '800' }}>{food.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <GameButton title="Отдых" icon="💤" variant="mint" compact style={{ flex: 1 }} disabled={busy || selectedCare.last_rested_date === localDateKey()} onPress={() => handleCare('rest')} />
            <GameButton title="Поиграть вместе" icon="♫" variant="gold" compact style={{ flex: 1 }} disabled={busy || selectedCare.last_played_date === localDateKey() || selectedCare.energy < 12 || selectedCare.hunger < 15} onPress={() => handleCare('play')} />
          </View>
          <GameButton title={`МИНИ-ИГРЫ ДЛЯ НАСТРОЕНИЯ · ${moodGamesLeft}/${MOOD_GAMES_PER_DAY}`} icon="🎮" variant="soft" compact disabled={moodGamesLeft === 0 || selectedCare.mood >= 100} onPress={() => navigation.navigate('MoodGames', { memberId: selectedMember.id })} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: COLORS.muted, fontSize: 8, flex: 1 }}>Еду покупай в магазине · совместная игра даёт +3 BP</Text>
            <Pressable onPress={() => navigation.navigate('Shop')}><Text style={{ color: COLORS.plum, fontSize: 8, fontWeight: '900' }}>МАГАЗИН →</Text></Pressable>
          </View>
        </PixelPanel>
      ) : null}

      {selectedMember ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: '#FFF9EF', padding: 7, borderRadius: 3 }}>
          <PixelCharacter memberId={selectedMember.id} state={reaction === 'practice' ? 'practice' : 'happy'} size={48} reduceMotion={settings.reducedAnimations} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{selectedMember.name}</Text>
            <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 2 }}>{selectedMember.instrument} · {selectedMember.bond_points} Bond</Text>
            <Text style={{ color: COLORS.plum, fontSize: 9, marginTop: 2 }} numberOfLines={1}>{dialogue}</Text>
          </View>
          <View style={{ gap: 4 }}>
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
      {nextQuest ? (
        <Pressable onPress={() => navigation.navigate('Missions')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#EDE4F2', borderWidth: 1, borderColor: '#B7A2C3', borderRadius: 3 }}>
          <Ionicons name="document-text-outline" size={17} color={COLORS.plum} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900' }}>{nextQuest.quest_type === 'daily' ? 'МИССИЯ ДНЯ' : 'МИССИЯ НЕДЕЛИ'}{nextQuest.target > 1 ? ` · ${nextQuest.progress}/${nextQuest.target}` : ''}</Text>
            <Text style={{ color: COLORS.ink, fontSize: 9 }} numberOfLines={1}>{nextQuest.title}</Text>
          </View>
          <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900' }}>+{nextQuest.reward_coins} монет →</Text>
        </Pressable>
      ) : (
        <Text style={{ color: COLORS.muted, fontSize: 9, textAlign: 'center' }}>Все миссии выполнены. Можно сыграть в аркаде!</Text>
      )}
    </ScrollView>
    </SafeAreaView>
  );
}
