import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Icon, { IconText } from '../components/Icon';
import { HeroPanel, LOOK, Meter, PageHeader, Spotlight, Tag } from '../components/ClubUi';
import { showDialog } from '../components/GameDialog';
import { PopupButton } from '../components/Popup';
import { useHoldMissionToasts } from '../components/MissionToast';
import PixelCharacter from '../components/PixelCharacter';
import GachaRevealModal from '../components/GachaRevealModal';
import { Screen, useUiSound } from '../components/ui';
import { INSTRUMENT_ICONS, INSTRUMENT_SOUNDS } from '../utils/characters';
import { COLORS, GACHA_BACKGROUND_CHANCE, GACHA_BATCH_SIZE, GACHA_CHARACTER_CHANCE, GACHA_FOOD_CHANCE, GACHA_ITEM_CHANCE, GACHA_PITY_LIMIT, GACHA_PULL_COST, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getBondRank } from '../services/ProgressService';

const percent = (chance) => `${Math.round(chance * 100)}%`;
const CHANCES = [
  ['Героиня', GACHA_CHARACTER_CHANCE, '#FFD166'], ['Фон', GACHA_BACKGROUND_CHANCE, '#FF8FC7'],
  ['Предмет', GACHA_ITEM_CHANCE, '#C4AEFF'], ['Еда', GACHA_FOOD_CHANCE, '#7FE0A8'],
];

export default function MembersScreen() {
  const navigation = useNavigation();
  const play = useUiSound();
  const members = useGameStore((s) => s.members);
  const inventory = useGameStore((s) => s.inventory);
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const gacha = useGameStore((s) => s.gacha);
  const settings = useGameStore((s) => s.settings);
  const busy = useGameStore((s) => s.busy);
  const pullCharacters = useGameStore((s) => s.pullCharacters);
  const [activePull, setActivePull] = React.useState(null);
  const [shakes, setShakes] = React.useState({}); // taps on members who have not joined
  const unlockedCount = members.filter((member) => member.is_unlocked === 1 || member.is_unlocked === true).length;
  const pityCount = gacha?.pulls_since_character || 0;
  const coins = club?.coins || 0;
  const allCollected = unlockedCount >= MEMBERS.length;
  useHoldMissionToasts(activePull !== null);

  const openMember = (member, unlocked) => {
    if (unlocked) {
      play(INSTRUMENT_SOUNDS[member.id]);
      navigation.navigate('MemberDetails', { memberId: member.id });
      return;
    }
    setShakes((value) => ({ ...value, [member.id]: (value[member.id] || 0) + 1 }));
    showDialog({
      tone: 'locked', memberId: member.id, silhouette: true, title: 'Она ещё не в клубе',
      message: 'Поймай её сигнал в Радио клуба.',
      rows: [{ label: 'Шанс за крутку', value: percent(GACHA_CHARACTER_CHANCE) }, { label: 'Круток до гарантии', value: String(Math.max(0, GACHA_PITY_LIMIT - pityCount)) }],
    });
  };

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / ROSTER" title="Герои клуба" subtitle="Знакомься и укрепляй дружбу." right={<Tag label={`${unlockedCount} из ${MEMBERS.length}`} color="#DDF0E1" textColor="#2F6340" />} />

      <HeroPanel style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 15, borderWidth: 2, borderColor: LOOK.gold, backgroundColor: '#64496F', alignItems: 'center', justifyContent: 'center' }}><Icon name="radio" size={36} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: LOOK.cream, fontWeight: '900', fontSize: 18 }}>Радио клуба</Text>
            <Text style={{ color: LOOK.soft, fontSize: 12, marginTop: 2 }}>{allCollected ? 'Весь состав собран!' : 'Героини, фоны, предметы и еда'}</Text>
          </View>
          <Tag icon="coin" label={`${coins}`} />
        </View>
        {!allCollected ? (
          <>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {CHANCES.map(([label, chance, color]) => (
                <View key={label} style={{ flex: 1, alignItems: 'center', borderRadius: 11, backgroundColor: LOOK.darkDeep, borderWidth: 1.5, borderColor: `${color}88`, paddingVertical: 6 }}>
                  <Text style={{ color, fontSize: 15, fontWeight: '900' }}>{percent(chance)}</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: LOOK.soft, fontSize: 11, marginTop: 1 }}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={{ gap: 5 }}>
              <Meter value={(pityCount / GACHA_PITY_LIMIT) * 100} color={LOOK.gold} track={LOOK.darkDeep} border="#1E1626" />
              <Text style={{ color: LOOK.soft, fontSize: 12 }}>{`Гарантия новой героини: ${pityCount}/${GACHA_PITY_LIMIT}`}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 9 }}>
              <PopupButton testID="pull-1" title={`Крутка · ${GACHA_PULL_COST}`} variant="quiet" style={{ flex: 1 }} disabled={busy || coins < GACHA_PULL_COST} onPress={() => setActivePull(1)} />
              <PopupButton testID="pull-10" title={`${GACHA_BATCH_SIZE} круток · ${GACHA_BATCH_SIZE * GACHA_PULL_COST}`} style={{ flex: 1.3 }} disabled={busy || coins < GACHA_BATCH_SIZE * GACHA_PULL_COST} onPress={() => setActivePull(GACHA_BATCH_SIZE)} />
            </View>
          </>
        ) : <Text style={{ color: LOOK.soft, fontSize: 12 }}>{`Круток сделано: ${gacha?.total_pulls || 0}`}</Text>}
      </HeroPanel>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 13 }}>
        {MEMBERS.map((member) => {
          const data = members.find((row) => row.id === member.id) || { bond_points: 0, is_unlocked: 0 };
          const unlocked = data.is_unlocked === 1 || data.is_unlocked === true;
          const rank = getBondRank(data.bond_points);
          const pct = rank.next ? ((data.bond_points - rank.from) / (rank.next - rank.from)) * 100 : 100;
          const selected = unlocked && profile?.selected_member_id === member.id;
          return (
            <Pressable
              key={member.id}
              testID={`member-${member.id}`}
              accessibilityRole="button"
              accessibilityLabel={unlocked ? member.name : 'Ещё не в клубе'}
              onPress={() => openMember(member, unlocked)}
              style={({ pressed }) => ({ width: '48.3%', borderRadius: LOOK.radius, borderWidth: selected ? 3 : 2, borderBottomWidth: 5, borderColor: selected ? '#C2577A' : COLORS.plumDark, backgroundColor: unlocked ? COLORS.paper : '#DDD4DE', overflow: 'hidden', transform: [{ scale: pressed ? 0.96 : 1 }] })}
            >
              <View style={{ height: 146, alignItems: 'center', justifyContent: 'flex-end', backgroundColor: unlocked ? `${member.accent}45` : '#B9AABF', overflow: 'hidden' }}>
                <Spotlight color={unlocked ? member.accent : '#FFFFFF'} size={168} />
                <PixelCharacter memberId={member.id} size={132} reduceMotion={settings.reducedAnimations} accessories={inventory.filter((item) => item.is_equipped && item.equipped_member_id === member.id)} lively={unlocked} shadow silhouette={!unlocked} reactionKey={shakes[member.id] || 0} style={{ opacity: unlocked ? 1 : 0.75 }} />
                {!unlocked ? <View style={{ position: 'absolute', bottom: 10, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.plumDark, borderWidth: 2, borderColor: LOOK.gold }}><Ionicons name="lock-closed" size={18} color={LOOK.gold} /></View> : null}
                {selected ? <Tag icon="star" label="В фокусе" color="#FBE0E6" textColor="#93375A" style={{ position: 'absolute', top: 7, left: 7 }} /> : null}
              </View>
              <View style={{ height: 5, backgroundColor: unlocked ? member.accent : '#8E7CA6' }} />
              <View style={{ padding: 10, gap: 5, minHeight: 96 }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.ink, fontSize: 15, fontWeight: '900' }}>{unlocked ? member.name : '???'}</Text>
                <IconText icon={unlocked ? INSTRUMENT_ICONS[member.id] : undefined} size={16} numberOfLines={1} style={{ color: LOOK.text, fontSize: 12 }}>{unlocked ? member.instrument : 'Ждёт в Радио клуба'}</IconText>
                {unlocked ? (
                  <View style={{ gap: 5, marginTop: 3 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: '#93375A', fontSize: 11, fontWeight: '900' }}>{rank.title}</Text>
                      <IconText icon="heart" size={13} gap={3} style={{ color: LOOK.text, fontSize: 11 }}>{data.bond_points}</IconText>
                    </View>
                    <Meter value={pct} height={9} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <GachaRevealModal visible={activePull !== null} count={activePull || 1} coins={coins} pityCount={pityCount} reduceMotion={settings.reducedAnimations} onPull={pullCharacters} onClose={() => setActivePull(null)} />
    </Screen>
  );
}
