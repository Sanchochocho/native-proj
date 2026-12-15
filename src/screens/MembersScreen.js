import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useHoldMissionToasts } from '../components/MissionToast';
import PixelCharacter from '../components/PixelCharacter';
import GachaRevealModal from '../components/GachaRevealModal';
import { GameButton, PixelPanel, Pill, ProgressBar, Screen } from '../components/ui';
import { COLORS, GACHA_BATCH_SIZE, GACHA_CHARACTER_CHANCE, GACHA_FOOD_CHANCE, GACHA_ITEM_CHANCE, GACHA_PITY_LIMIT, GACHA_PULL_COST, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getBondRank } from '../services/ProgressService';

export default function MembersScreen() {
  const navigation = useNavigation();
  const members = useGameStore((s) => s.members);
  const inventory = useGameStore((s) => s.inventory);
  const profile = useGameStore((s) => s.profile);
  const club = useGameStore((s) => s.club);
  const gacha = useGameStore((s) => s.gacha);
  const settings = useGameStore((s) => s.settings);
  const busy = useGameStore((s) => s.busy);
  const pullCharacters = useGameStore((s) => s.pullCharacters);
  const [activePull, setActivePull] = React.useState(null);
  const unlockedCount = members.filter((member) => member.is_unlocked === 1 || member.is_unlocked === true).length;
  const pityCount = gacha?.pulls_since_character || 0;
  const coins = club?.coins || 0;
  const allCollected = unlockedCount >= MEMBERS.length;
  const lockedMembers = MEMBERS.filter((member) => !members.some((row) => row.id === member.id && (row.is_unlocked === 1 || row.is_unlocked === true)));

  const confirmPull = (count) => setActivePull(count);
  useHoldMissionToasts(activePull !== null);

  return (
    <Screen>
      <View>
        <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>LIGHT MUSIC CLUB / ROSTER</Text>
        <Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 3 }}>Герои клуба</Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Знакомься с участницами и укрепляй дружбу.</Text>
      </View>

      <PixelPanel dark style={{ gap: 9 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 42, height: 42, backgroundColor: '#75627A', borderWidth: 2, borderColor: '#F6DEDC', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 24 }}>📻</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#FFF7EF', fontWeight: '900', fontSize: 14 }}>Радио клуба</Text>
            <Text style={{ color: '#DFD2E3', fontSize: 10, marginTop: 2 }}>{allCollected ? 'Весь состав собран!' : `Новые участницы из круток · ${unlockedCount}/${MEMBERS.length}`}</Text>
          </View>
          <Pill label={`◉ ${coins}`} color={COLORS.goldLight} textColor="#8C682F" />
        </View>
        <Text style={{ color: '#FFF7EF', fontSize: 10, fontWeight: '800' }}>Персонаж {Math.round(GACHA_CHARACTER_CHANCE * 100)}% · предмет {Math.round(GACHA_ITEM_CHANCE * 100)}% · еда {Math.round(GACHA_FOOD_CHANCE * 100)}% за крутку</Text>
        <View style={{ gap: 4 }}>
          <ProgressBar value={(pityCount / GACHA_PITY_LIMIT) * 100} color={COLORS.gold} track="#6B596E" height={9} />
          <Text style={{ color: '#DFD2E3', fontSize: 9 }}>{allCollected ? `${gacha?.total_pulls || 0} круток всего` : `Гарантия нового персонажа: ${pityCount}/${GACHA_PITY_LIMIT}`}</Text>
        </View>
        {!allCollected ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <GameButton title={`Крутка · ${GACHA_PULL_COST}`} icon="✦" variant="gold" compact style={{ flex: 1 }} disabled={busy || coins < GACHA_PULL_COST} loading={busy} onPress={() => confirmPull(1)} />
            <GameButton title={`${GACHA_BATCH_SIZE} круток · ${GACHA_BATCH_SIZE * GACHA_PULL_COST}`} icon="✦" variant="soft" compact style={{ flex: 1 }} disabled={busy || coins < GACHA_BATCH_SIZE * GACHA_PULL_COST} onPress={() => confirmPull(GACHA_BATCH_SIZE)} />
          </View>
        ) : null}
        <Text style={{ color: '#DFD2E3', fontSize: 9, lineHeight: 14 }}>Монеты за задания можно тратить на крутки. После выпадения гарантия начинается заново.</Text>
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
              else Alert.alert('Героиня пока закрыта', `${member.shortName} может выпасть из Радио клуба. Шанс персонажа — ${Math.round(GACHA_CHARACTER_CHANCE * 100)}% за крутку, гарантия — после ${GACHA_PITY_LIMIT} попыток.`);
            }} style={{ width: '48.5%' }}>
              <View style={{ backgroundColor: unlocked ? '#FFF9EF' : '#E7E0E2', borderWidth: selected ? 3 : 2, borderColor: selected ? COLORS.rose : COLORS.plumDark, borderRadius: 4, padding: 9, minHeight: 236 }}>
                <View style={{ alignItems: 'center', backgroundColor: unlocked ? member.accent + '25' : '#D2C9CF', borderWidth: 1, borderColor: '#C8B6BE', paddingTop: 3, marginBottom: 8, minHeight: 120, justifyContent: 'center' }}>
                  <PixelCharacter memberId={member.id} size={108} state="idle" reduceMotion={settings.reducedAnimations} accessories={inventory.filter((item) => item.is_equipped && item.equipped_member_id === member.id)} style={{ opacity: unlocked ? 1 : 0.15 }} />
                  {!unlocked ? <View style={{ position: 'absolute', width: 39, height: 39, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4E3D52', borderWidth: 2, borderColor: '#FFF1E4' }}><Ionicons name="lock-closed" size={20} color="#FFF1E4" /></View> : null}
                  {selected && unlocked ? <Pill label="ФОКУС" color={COLORS.roseLight} textColor={COLORS.plum} style={{ position: 'absolute', top: 5, right: 5 }} /> : null}
                </View>
                <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{unlocked ? member.name : '???'}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 3 }}>{unlocked ? member.instrument : 'Персонаж из Радио клуба'}</Text>
                {unlocked ? (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9, marginBottom: 5 }}>
                      <Text style={{ color: COLORS.muted, fontSize: 8 }}>♡ {data.bond_points} BP</Text>
                      <Text style={{ color: COLORS.plum, fontSize: 8, fontWeight: '900' }}>{rank.title}</Text>
                    </View>
                    <ProgressBar value={pct} color={COLORS.rose} height={6} />
                  </>
                ) : (
                  <Text style={{ color: COLORS.plum, fontSize: 8, fontWeight: '900', marginTop: 12 }}>★ ПОПРОБУЙ КРУТКУ</Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      <GachaRevealModal visible={activePull !== null} count={activePull || 1} coins={coins} pityCount={pityCount} lockedMembers={lockedMembers} onPull={pullCharacters} onClose={() => setActivePull(null)} />
    </Screen>
  );
}
