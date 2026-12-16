import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import { LOOK, NeedMeters, PageHeader, Panel, RowCard, Tag } from '../components/ClubUi';
import { showDialog, showError } from '../components/GameDialog';
import { PopupButton, PopupModal } from '../components/Popup';
import DialogueBar, { TAIL_SPACE } from '../components/DialogueBar';
import RoomAmbientEffects from '../components/RoomAmbientEffects';
import { useHoldMissionToasts } from '../components/MissionToast';
import { Card, cardStyle, GameButton, ProgressBar, Screen, SectionTitle, useUiSound } from '../components/ui';
import { CARE_FOODS, COLORS, MEMBERS, MOOD_GAMES_PER_DAY } from '../utils/constants';
import { getItemThumbnail } from '../utils/itemImages';
import { roomItemBox } from '../utils/placements';
import { INSTRUMENT_SOUNDS, pickLine } from '../utils/characters';
import { useGameStore } from '../store/gameStore';
import { getLevelProgress } from '../services/ProgressService';
import { isOpen } from '../quests/catalog';
import { useNow } from '../quests/useQuestClock';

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

function careStatus(care) {
  if (!care) return 'Проверяем состояние клуба…';
  if (care.hunger < 30) return 'Проголодалась';
  if (care.energy < 30) return 'Устала';
  if (care.mood < 30) return 'Скучает';
  if (care.hunger >= 65 && care.energy >= 65 && care.mood >= 65) return 'Всё отлично';
  return 'Всё спокойно';
}

function statusLook(care) {
  if (careStatus(care) === 'Всё отлично') return { color: '#DDF0E1', textColor: '#2F6340' };
  return care.hunger < 30 || care.energy < 30 || care.mood < 30 ? { color: '#FBDDE0', textColor: '#8E3243' } : { color: '#FFFDF8', textColor: '#765417' };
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
  const [playing, setPlaying] = useState(false); // «Поиграть вместе» is going on
  const [taps, setTaps] = useState({}); // reactions played so far by member
  const playTimer = useRef(null);
  useEffect(() => () => clearTimeout(playTimer.current), []);
  const react = (memberId) => setTaps((value) => ({ ...value, [memberId]: (value[memberId] || 0) + 1 }));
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
  const stageWidth = width - 38; // screen padding and the frame
  const characterSize = Math.max(54, Math.min(90, stageHeight * 0.34));

  const talkToMember = (member, isUnlocked) => {
    react(member.id);
    if (!isUnlocked) {
      showDialog({
        tone: 'locked', memberId: member.id, silhouette: true, title: 'Она ещё не в клубе',
        message: 'Поймай её сигнал в Радио клуба. Монеты на крутки дают миссии и аркада.',
        buttons: [{ text: 'Позже', style: 'cancel' }, { text: 'К радио', onPress: () => navigation.navigate('Members') }],
      });
      return;
    }
    playSound(INSTRUMENT_SOUNDS[member.id] || 'click');
    setSelected(member.id);
    setDialogue(pickLine(member.id, dialogue));
  };

  const handleCare = async (action, foodId = null) => {
    if (!selectedMember) return;
    try {
      const result = await careForMember(selectedMember.id, action, foodId);
      if (action === 'play') {
        clearTimeout(playTimer.current);
        setPlaying(true);
        playTimer.current = setTimeout(() => setPlaying(false), 2600);
      } else react(selectedMember.id);
      setDialogue(result.newlyUnlocked?.length ? `${result.message} Открыто новое достижение!` : result.message);
      playSound(action === 'feed' ? 'coin' : 'success');
    } catch (error) {
      showError('Пока не получается', error);
    }
  };

  const handleClubVisit = async () => {
    try {
      const result = await claimDailyClubVisit();
      setDialogue(`Рада, что ты заглянула! +${result.coins} монет и немного хорошего настроения всему клубу.`);
      unlockedMembers.forEach((member) => react(member.id));
      playSound('coin');
    } catch (error) {
      showDialog({ icon: '🌙', title: 'Клуб уже тебя видел', message: error.message || 'Попробуй снова завтра.' });
    }
  };

  const selectBackground = async (item) => {
    try {
      if (item && item.item_id !== activeBackground?.item_id) await equipRoomItem(item.item_id, null);
      if (!item && activeBackground) await unequipRoomItem(activeBackground.item_id);
      setBackgroundPickerVisible(false);
      playSound('success');
    } catch (error) {
      setBackgroundPickerVisible(false); // the message would be hidden under the window
      showError('Не удалось сменить фон', error);
    }
  };

  return (
<<<<<<< HEAD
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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View accessibilityRole="text" accessibilityLabel={`Баланс: ${club?.coins || 0} монет`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: COLORS.goldLight, borderWidth: 1, borderColor: '#D9B975', borderRadius: 3 }}>
              <Ionicons name="cash-outline" color="#9A7135" size={15} />
              <Text style={{ color: '#8C682F', fontSize: 12, fontWeight: '900' }}>{club?.coins || 0} монет</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Настройки" onPress={() => navigation.navigate('Settings')} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.goldLight, borderWidth: 1, borderColor: '#D9B975', borderRadius: 3 }}>
              <Ionicons name="settings-outline" size={16} color={COLORS.plum} />
            </Pressable>
          </View>
        </View>
      </View>
=======
    <Screen>
      <PageHeader
        eyebrow="LIGHT MUSIC CLUB / ROOM" title={`Привет, ${profile?.nickname || 'Player'}!`} subtitle="Сегодня в клубе тебя ждут ♡"
        right={(
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Tag label={`◉ ${club?.coins || 0}`} style={{ alignSelf: 'center' }} />
            <Pressable testID="club-settings" accessibilityRole="button" accessibilityLabel="Настройки" hitSlop={6} onPress={() => { playSound('click'); navigation.navigate('Settings'); }} style={({ pressed }) => [cardStyle(pressed), { width: 44, height: pressed ? 41 : 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="settings-outline" size={20} color={COLORS.plumDark} />
            </Pressable>
          </View>
        )}
      />
>>>>>>> b48e70220bf70b85f4bd6a1b01f16030c739be62

      <Card padding={12} style={{ gap: 7 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Уровень клуба · {progress.level}</Text>
          <Text style={{ color: COLORS.muted, fontSize: 12 }}>{progress.total}/{progress.nextThreshold} XP</Text>
        </View>
        <ProgressBar value={progress.percentage} color={COLORS.gold} />
      </Card>

      {dailyCheckinClaimed ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderRadius: 13, backgroundColor: '#DDF0E1', borderWidth: 2, borderColor: '#3F7350', paddingHorizontal: 12, paddingVertical: 9 }}>
          <Text style={{ flex: 1, color: '#2F6340', fontSize: 13, fontWeight: '900' }}>Ты уже в клубе сегодня ♡</Text>
          <Tag label="+5 монет" />
        </View>
      ) : (
        <GameButton title="Заглянуть в клуб · +5 монет" icon="♡" disabled={busy} loading={busy} onPress={handleClubVisit} />
      )}

      <SectionTitle title="Клубная комната" subtitle={`Фон: ${activeBackground?.name || 'Классическая комната'}`} right={<GameButton title="Сменить фон" variant="quiet" compact disabled={busy} onPress={() => setBackgroundPickerVisible(true)} />} />

      <View style={{ borderWidth: 3, borderBottomWidth: 8, borderColor: LOOK.darkDeep, borderRadius: 20, overflow: 'hidden', backgroundColor: '#D9B6A9' }}>
        <View testID="club-stage" style={{ width: '100%', height: stageHeight }}>
          <Image source={activeBackgroundSource} resizeMode="stretch" style={{ position: 'absolute', width: '100%', height: '100%' }} fadeDuration={0} />
          <RoomAmbientEffects reduceMotion={settings.reducedAnimations} />
          {roomDecor.map((item) => ROOM_ITEMS[item.asset_key] ? (
            <Image
              key={item.item_id}
              testID={`room-${item.asset_key}`}
              pointerEvents="none"
              source={ROOM_ITEMS[item.asset_key]}
              style={{ position: 'absolute', ...roomItemBox(item.asset_key, activeBackground?.asset_key || 'clubroom_bg', stageWidth, stageHeight) }}
              resizeMode="contain"
              fadeDuration={0}
            />
          ) : null)}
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
                testID={`club-${member.id}`}
                accessibilityRole="button"
                accessibilityLabel={isUnlocked ? member.name : 'Ещё не в клубе'}
                onPress={() => talkToMember(member, isUnlocked)}
                style={{ position: 'absolute', left, bottom: TAIL_SPACE, width: '20%', alignItems: 'center', justifyContent: 'flex-end', minHeight: characterSize + 18 }}
              >
                <View style={{ width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                  <PixelCharacter memberId={member.id} state={active && playing ? 'practice' : 'idle'} size={characterSize} reduceMotion={settings.reducedAnimations} accessories={memberItems} reactionKey={taps[member.id] || 0} lively={isUnlocked} shadow silhouette={!isUnlocked} style={{ opacity: isUnlocked ? 1 : 0.5 }} />
                  {!isUnlocked ? (
                    <View style={{ position: 'absolute', top: '34%', backgroundColor: COLORS.plumDark, borderWidth: 2, borderColor: LOOK.gold, borderRadius: 13, padding: 4 }}>
                      <Ionicons name="lock-closed" size={14} color={LOOK.gold} />
                    </View>
                  ) : null}
                  {isUnlocked && careIcon ? <View style={{ position: 'absolute', top: 1, left: 1, width: 23, height: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF8E9', borderWidth: 1, borderColor: COLORS.danger, borderRadius: 12 }}><Text style={{ fontSize: 13 }}>{careIcon}</Text></View> : null}
                </View>
                <View style={{ backgroundColor: active && isUnlocked ? LOOK.gold : LOOK.cream, borderColor: LOOK.darkDeep, borderWidth: 1.5, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1, minWidth: 36, alignItems: 'center' }}>
                  <Text style={{ color: COLORS.plumDark, fontSize: 10, fontWeight: '900' }}>{isUnlocked ? member.shortName : '???'}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        {selectedMember ? (
          <DialogueBar
            member={{ ...MEMBERS.find((member) => member.id === selectedMember.id), ...selectedMember }}
            bond={selectedMember.bond_points} text={dialogue} pose={playing ? 'practice' : 'happy'}
            index={Math.max(0, MEMBERS.findIndex((member) => member.id === selectedMember.id))} columns={MEMBERS.length} width={stageWidth}
            reduceMotion={settings.reducedAnimations} onProfile={() => { playSound('click'); navigation.navigate('MemberDetails', { memberId: selectedMember.id }); }}
          />
        ) : null}
      </View>

      <PopupModal
        visible={backgroundPickerVisible}
        onClose={() => !busy && setBackgroundPickerVisible(false)}
        scroll
        wideImage={activeBackgroundSource}
        title="Фон клубной комнаты"
        subtitle="Здесь все твои фоны. Новые есть в магазине и Радио клуба."
        footer={(
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PopupButton title="Закрыть" variant="quiet" style={{ flex: 1 }} disabled={busy} onPress={() => setBackgroundPickerVisible(false)} />
            <PopupButton title="В магазин" style={{ flex: 1 }} onPress={() => { setBackgroundPickerVisible(false); navigation.navigate('Shop'); }} />
          </View>
        )}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
          {[
            { id: 'classic', name: 'Классическая комната', source: CLASSIC_ROOM_BACKGROUND, thumbnail: getItemThumbnail('clubroom_bg'), item: null },
            ...ownedBackgrounds.map((item) => ({ id: item.item_id, name: item.name, source: ROOM_BACKGROUNDS[item.asset_key], thumbnail: getItemThumbnail(item.asset_key), item })),
          ].map((option) => {
            const selectedBackground = option.item ? activeBackground?.item_id === option.item.item_id : !activeBackground;
            return (
              <Pressable key={option.id} testID={`background-${option.id}`} accessibilityRole="button" accessibilityState={{ selected: selectedBackground }} disabled={busy} onPress={() => selectBackground(option.item)} style={({ pressed }) => ({ width: '48.3%', borderRadius: 13, borderWidth: 3, borderColor: selectedBackground ? '#5E9A6F' : '#CDB9C6', backgroundColor: '#FFFDF8', overflow: 'hidden', opacity: busy ? 0.65 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                <Image source={option.thumbnail} resizeMode="cover" style={{ height: 82, width: '100%' }} fadeDuration={0} />
                <Text numberOfLines={2} style={{ color: COLORS.ink, fontSize: 12, lineHeight: 15, fontWeight: '900', minHeight: 30, margin: 7 }}>{option.name}</Text>
                {selectedBackground ? <Tag label="✓ Сейчас" color="#E2F3E5" textColor="#2F6340" style={{ position: 'absolute', right: 5, top: 5 }} /> : null}
              </Pressable>
            );
          })}
        </View>
      </PopupModal>

      {selectedMember && selectedCare ? (
        <Panel title={`Забота · ${selectedMember.shortName}`} icon="🍰" accent="#FBE9BF" right={<Tag {...statusLook(selectedCare)} label={careStatus(selectedCare)} />} bodyStyle={{ gap: 14 }}>
          <NeedMeters care={selectedCare} />
          <View style={{ gap: 8 }}>
            <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>Чем угостить?</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {CARE_FOODS.map((food) => {
                const quantity = foodStock.find((entry) => entry.food_id === food.id)?.quantity || 0;
                const canFeed = selectedCare.last_fed_date !== localDateKey() && quantity > 0;
                return (
                  <Pressable key={food.id} testID={`feed-${food.id}`} accessibilityRole="button" disabled={busy || !canFeed} onPress={() => handleCare('feed', food.id)} style={({ pressed }) => ({ flex: 1, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 2, padding: 4, borderRadius: 12, borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, marginTop: pressed ? 2 : 0, borderColor: COLORS.plumDark, backgroundColor: canFeed ? '#FBE9BF' : '#EFE7E4', opacity: busy || !canFeed ? 0.55 : 1 })}>
                    <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '800' }}>{food.icon} ×{quantity}</Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.ink, fontSize: 11, fontWeight: '800' }}>{food.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: 9 }}>
            <View style={{ flexDirection: 'row', gap: 9 }}>
              <GameButton title="Отдых" icon="💤" variant="mint" compact style={{ flex: 1 }} disabled={busy || selectedCare.last_rested_date === localDateKey()} onPress={() => handleCare('rest')} />
              <GameButton title="Играть вместе" icon="♫" compact style={{ flex: 1.35 }} disabled={busy || selectedCare.last_played_date === localDateKey() || selectedCare.energy < 12 || selectedCare.hunger < 15} onPress={() => handleCare('play')} />
            </View>
            <GameButton title={`Игры для настроения · ${moodGamesLeft}/${MOOD_GAMES_PER_DAY}`} icon="🎮" variant="soft" compact disabled={moodGamesLeft === 0 || selectedCare.mood >= 100} onPress={() => navigation.navigate('MoodGames', { memberId: selectedMember.id })} />
          </View>
          <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 17 }}>Еда продаётся в магазине. Игра вместе даёт +3 к дружбе.</Text>
        </Panel>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <GameButton title="Миссии" variant="quiet" compact style={{ flex: 1 }} onPress={() => navigation.navigate('Missions')} />
        <GameButton title="Аркада" variant="quiet" compact style={{ flex: 1 }} onPress={() => navigation.navigate('Arcade')} />
        <GameButton title="Магазин" variant="quiet" compact style={{ flex: 1 }} onPress={() => navigation.navigate('Shop')} />
      </View>
      {nextQuest ? (
        <RowCard
          testID="next-quest" icon={nextQuest.icon || '📋'} color="#EBDDF3" title={nextQuest.title} onPress={() => navigation.navigate('Missions')}
          subtitle={`${nextQuest.quest_type === 'daily' ? 'Миссия дня' : 'Миссия недели'}${nextQuest.target > 1 ? ` · ${nextQuest.progress}/${nextQuest.target}` : ''}`}
          right={<Tag label={`◉ ${nextQuest.reward_coins}`} />}
        />
      ) : <RowCard icon="🎉" color="#DDF0E1" title="Все миссии выполнены" subtitle="Можно сыграть в аркаде!" onPress={() => navigation.navigate('Arcade')} />}
    </Screen>
  );
}
