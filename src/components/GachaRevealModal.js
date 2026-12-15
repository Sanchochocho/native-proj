import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PixelCharacter from './PixelCharacter';
import { GameButton, ProgressBar, useUiSound } from './ui';
import {
  COLORS, GACHA_CHARACTER_CHANCE, GACHA_FOOD_CHANCE, GACHA_ITEM_CHANCE,
  GACHA_PITY_LIMIT, GACHA_PULL_COST, MEMBERS,
} from '../utils/constants';

const SPIN_MS_SINGLE = 4600;
const SPIN_MS_BATCH = 5200;
const DECODE_MS = 1050;
const ITEM_IMAGES = {
  pastel_ribbon: require('../../assets/items/wearables/ribbon.png'),
  star_hairpin: require('../../assets/items/wearables/star_hairpin.png'),
  music_badge: require('../../assets/items/wearables/music_badge.png'),
  pick_charm: require('../../assets/items/wearables/pick_charm.png'),
  tea_set: require('../../assets/items/tea_set.png'),
  club_poster: require('../../assets/items/club_poster.png'),
  warm_lamp: require('../../assets/items/warm_lamp.png'),
  flower_pot: require('../../assets/items/flower_pot.png'),
  music_stand: require('../../assets/items/music_stand.png'),
  metronome: require('../../assets/items/metronome.png'),
};

function rewardGlyph(pull) {
  if (pull?.type === 'character') return '🎸';
  if (pull?.type === 'food') return pull.icon || '🍪';
  if (pull?.type === 'coins') return '◉';
  if (pull?.type === 'item') {
    if (pull.category === 'accessories') return '🎀';
    if (pull.category === 'music') return '🎼';
    return '🪴';
  }
  return '〰';
}

function rewardName(pull) {
  if (!pull || pull.type === 'none') return 'Помеха';
  if (pull.type === 'character') return pull.member?.shortName || MEMBERS.find((member) => member.id === pull.memberId)?.shortName || 'Новая участница';
  if (pull.type === 'coins') return `+${pull.coinsAwarded} монет`;
  return pull.itemName || pull.foodName || 'Награда';
}

export default function GachaRevealModal({ visible, count, coins = 0, pityCount = 0, lockedMembers = [], onPull, onClose }) {
  const [phase, setPhase] = useState('confirm');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [revealIndex, setRevealIndex] = useState(-1);
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const entrance = useRef(new Animated.Value(1)).current;
  const drawPromiseRef = useRef(null);
  const sound = useUiSound();
  const soundRef = useRef(sound);
  const pullRef = useRef(onPull);
  soundRef.current = sound;
  pullRef.current = onPull;

  useEffect(() => {
    drawPromiseRef.current = null;
    if (visible) {
      setPhase('confirm');
      setResult(null);
      setError('');
      setPreviewIndex(Math.floor(Math.random() * Math.max(1, MEMBERS.length)));
      setRevealIndex(-1);
      spin.setValue(0);
      pulse.setValue(0);
      progress.setValue(0);
      entrance.setValue(0.88);
      Animated.spring(entrance, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }).start();
    } else {
      setPhase('confirm');
      setResult(null);
      setError('');
      setRevealIndex(-1);
    }
  }, [visible, count, spin, pulse, progress, entrance]);

  useEffect(() => {
    if (!visible || phase !== 'confirm') return undefined;
    const idleLoop = Animated.loop(Animated.timing(spin, {
      toValue: 1,
      duration: 9000,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    idleLoop.start();
    return () => idleLoop.stop();
  }, [visible, phase, spin]);

  useEffect(() => {
    if (!visible || phase !== 'spinning') return undefined;
    let cancelled = false;
    let previewTimer;
    let durationTimer;
    let tickCount = 0;
    const spinDuration = count === 1 ? SPIN_MS_SINGLE : SPIN_MS_BATCH;
    const startedAt = Date.now();

    spin.setValue(0);
    Animated.timing(spin, {
      toValue: 3.3,
      duration: spinDuration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 440, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 440, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ])).start();
    Animated.timing(progress, {
      toValue: 0.82,
      duration: spinDuration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const tickPreview = () => {
      if (cancelled) return;
      tickCount += 1;
      setPreviewIndex((index) => (index + 1) % MEMBERS.length);
      const elapsed = Date.now() - startedAt;
      if ((elapsed < spinDuration * 0.72 && tickCount % 4 === 0) || (elapsed >= spinDuration * 0.72 && tickCount % 2 === 0)) soundRef.current('click');
      const delay = elapsed < spinDuration * 0.58 ? 105 : elapsed < spinDuration * 0.84 ? 230 : 430;
      previewTimer = setTimeout(tickPreview, delay);
    };
    tickPreview();

    const minimumTime = new Promise((resolve) => { durationTimer = setTimeout(resolve, spinDuration); });
    if (!drawPromiseRef.current) drawPromiseRef.current = Promise.resolve().then(() => pullRef.current(count));
    Promise.all([drawPromiseRef.current, minimumTime])
      .then(([drawResult]) => {
        if (cancelled) return;
        clearTimeout(previewTimer);
        pulse.stopAnimation();
        setResult(drawResult);
        setPhase('decoding');
      })
      .catch(async (drawError) => {
        await minimumTime;
        if (cancelled) return;
        clearTimeout(previewTimer);
        pulse.stopAnimation();
        setError(drawError.message || 'Не удалось настроить радио. Попробуй ещё раз.');
        setPhase('error');
      });

    return () => {
      cancelled = true;
      clearTimeout(durationTimer);
      clearTimeout(previewTimer);
      spin.stopAnimation();
      pulse.stopAnimation();
      progress.stopAnimation();
    };
  }, [visible, count, phase, spin, pulse, progress]);

  useEffect(() => {
    if (phase !== 'decoding') return undefined;
    Animated.timing(progress, { toValue: 1, duration: DECODE_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start();
    const timer = setTimeout(() => setPhase('showcase'), DECODE_MS);
    return () => clearTimeout(timer);
  }, [phase, progress]);

  useEffect(() => {
    if (phase !== 'showcase') return undefined;
    let index = 0;
    let timer;
    const pulls = result?.pulls || [];
    const stepMs = count === 1 ? 850 : 470;
    const revealNext = () => {
      if (index >= pulls.length) {
        setPhase('revealed');
        return;
      }
      const pull = pulls[index];
      setRevealIndex(index);
      soundRef.current(pull.type === 'character' ? 'unlock' : pull.type === 'none' ? 'miss' : 'coin');
      pulse.setValue(0);
      Animated.sequence([
        Animated.spring(pulse, { toValue: 1.18, speed: 12, bounciness: 11, useNativeDriver: true }),
        Animated.spring(pulse, { toValue: 1, speed: 15, bounciness: 7, useNativeDriver: true }),
      ]).start();
      index += 1;
      timer = setTimeout(revealNext, stepMs);
    };
    revealNext();
    return () => clearTimeout(timer);
  }, [phase, result, count, pulse]);

  useEffect(() => {
    if (phase === 'error') soundRef.current('miss');
  }, [phase]);

  const pulls = result?.pulls || [];
  const currentPull = revealIndex >= 0 ? pulls[revealIndex] : null;
  const isRevealing = phase === 'showcase' || phase === 'revealed';
  const unlockedMembers = result?.unlockedMembers || [];
  const newMembers = unlockedMembers.map((member) => ({ ...MEMBERS.find((entry) => entry.id === member.id), ...member }));
  const spotlightMember = currentPull?.type === 'character'
    ? newMembers.find((member) => member.id === currentPull.memberId) || MEMBERS.find((member) => member.id === currentPull.memberId)
    : null;
  const guaranteed = pulls.some((draw) => draw.guaranteed && draw.memberId);
  const hasRewards = pulls.some((draw) => draw.type !== 'none');
  const rewardCounts = pulls.reduce((counts, draw) => {
    counts[draw.type] = (counts[draw.type] || 0) + 1;
    return counts;
  }, {});
  const price = count * GACHA_PULL_COST;
  const remainingPity = Math.max(0, GACHA_PITY_LIMIT - pityCount);
  const guaranteedInBatch = count >= remainingPity;
  const previewMember = MEMBERS[previewIndex] || MEMBERS[0];
  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.05] });
  const revealScale = pulse.interpolate({ inputRange: [0, 1.18], outputRange: [0.78, 1.18], extrapolate: 'clamp' });
  const progressWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { if (phase !== 'spinning' && phase !== 'decoding' && phase !== 'showcase') onClose?.(); }}>
      <View style={{ flex: 1, backgroundColor: 'rgba(24, 16, 31, 0.91)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 18 }}>
        <ScrollView style={{ width: '100%', maxHeight: '96%' }} contentContainerStyle={{ alignItems: 'center' }} showsVerticalScrollIndicator={false}>
          <Animated.View style={{ width: '100%', maxWidth: 390, backgroundColor: '#33273D', borderWidth: 3, borderColor: '#D6B66F', paddingHorizontal: 17, paddingTop: 16, paddingBottom: 16, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 12, transform: [{ scale: entrance }] }}>
            {phase === 'confirm' ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 38, height: 38, borderWidth: 2, borderColor: '#EAD493', backgroundColor: '#65516E', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 21 }}>📻</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#F3D99C', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>LIGHT MUSIC CLUB</Text>
                    <Text style={{ color: '#FFF8ED', fontSize: 16, fontWeight: '900', marginTop: 2 }}>Радио клуба</Text>
                  </View>
                  <Pressable onPress={onClose} hitSlop={8} style={{ width: 32, height: 32, borderWidth: 1, borderColor: '#927E98', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={19} color="#F8EAF5" /></Pressable>
                </View>

                <View style={{ height: 166, marginTop: 13, backgroundColor: '#493951', borderWidth: 1, borderColor: '#806B89', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  <Animated.View style={{ position: 'absolute', width: 148, height: 148, borderRadius: 74, borderWidth: 2, borderStyle: 'dashed', borderColor: '#D6B66F', transform: [{ rotate: rotation }] }}><View style={{ position: 'absolute', top: -7, left: 64, width: 14, height: 14, borderRadius: 7, backgroundColor: '#FBE5A4' }} /></Animated.View>
                  <View style={{ position: 'absolute', width: 119, height: 119, borderRadius: 60, borderWidth: 1, borderColor: '#9D86A3', backgroundColor: '#5D4865' }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    {lockedMembers.slice(0, 3).map((member, index) => (
                      <View key={member.id} style={{ width: 68, height: 102, marginHorizontal: -7, alignItems: 'center', justifyContent: 'center', backgroundColor: `${member.accent}30`, borderWidth: 1, borderColor: '#B79EBB', transform: [{ translateY: index === 1 ? -8 : 5 }, { rotate: index === 1 ? '0deg' : index === 0 ? '-7deg' : '7deg' }], opacity: index === 1 ? 0.9 : 0.64 }}>
                        <PixelCharacter memberId={member.id} size={66} state="idle" reduceMotion style={{ opacity: 0.38 }} />
                        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(42, 30, 49, 0.45)' }}><Text style={{ color: '#FFF3D2', fontSize: 31, fontWeight: '900' }}>?</Text></View>
                      </View>
                    ))}
                  </View>
                  <View style={{ position: 'absolute', right: 10, top: 10, backgroundColor: '#F3D99C', paddingHorizontal: 8, paddingVertical: 5, transform: [{ rotate: '4deg' }] }}><Text style={{ color: '#49364D', fontSize: 9, fontWeight: '900' }}>{count === 1 ? 'ОДНА КРУТКА' : 'ПАКЕТ ×10'}</Text></View>
                </View>

                <Text style={{ color: '#FFF8ED', fontSize: 19, fontWeight: '900', textAlign: 'center', marginTop: 13 }}>{count === 1 ? 'Настроить радио?' : 'Поймать волну ×10?'}</Text>
                <Text style={{ color: '#DCCFE2', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 4 }}>В эфире могут появиться участницы клуба, магазинные вещи и угощения.</Text>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 13 }}>
                  <View style={{ flex: 1, backgroundColor: '#4A3A52', borderWidth: 1, borderColor: '#8A7691', padding: 10 }}>
                    <Text style={{ color: '#CDBFD2', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>СТОИМОСТЬ</Text>
                    <Text style={{ color: '#F7D98E', fontSize: 18, fontWeight: '900', marginTop: 3 }}>◉ {price}</Text>
                    <Text style={{ color: '#DCCFE2', fontSize: 9, marginTop: 1 }}>монет максимум</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: '#4A3A52', borderWidth: 1, borderColor: '#8A7691', padding: 10 }}>
                    <Text style={{ color: '#CDBFD2', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>ТВОЙ БАЛАНС</Text>
                    <Text style={{ color: '#FFF8ED', fontSize: 18, fontWeight: '900', marginTop: 3 }}>◉ {coins}</Text>
                    <Text style={{ color: '#DCCFE2', fontSize: 9, marginTop: 1 }}>останется {Math.max(0, coins - price)}</Text>
                  </View>
                </View>

                <View style={{ marginTop: 10, padding: 10, backgroundColor: '#44364B', borderLeftWidth: 3, borderLeftColor: '#E6C879' }}>
                  <Text style={{ color: '#FFF5E1', fontSize: 10, fontWeight: '900', marginBottom: 7 }}>Шансы за каждую крутку</Text>
                  <ChanceRow label="Новая участница" chance={GACHA_CHARACTER_CHANCE} color="#F3D991" />
                  <ChanceRow label="Предмет из магазина" chance={GACHA_ITEM_CHANCE} color="#C6AED7" />
                  <ChanceRow label="Угощение для клуба" chance={GACHA_FOOD_CHANCE} color="#EAA1AA" />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9, marginBottom: 4 }}>
                    <Text style={{ color: '#DCCFE2', fontSize: 9 }}>Гарантия персонажа</Text>
                    <Text style={{ color: '#DCCFE2', fontSize: 9 }}>{pityCount}/{GACHA_PITY_LIMIT} · осталось {remainingPity}</Text>
                  </View>
                  <ProgressBar value={(pityCount / GACHA_PITY_LIMIT) * 100} color={COLORS.gold} track="#6B596E" height={7} />
                  {guaranteedInBatch ? <Text style={{ color: '#F3D991', fontSize: 9, fontWeight: '900', marginTop: 6 }}>Гарантия может сработать в этой серии.</Text> : null}
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 13 }}>
                  <GameButton title="Назад" variant="ghost" compact style={{ flex: 0.8, borderColor: '#9C879F' }} onPress={onClose} />
                  <GameButton title={count === 1 ? `Крутить · ${price} ◉` : `Крутить ×10 · ${price} ◉`} icon="✦" variant="gold" compact style={{ flex: 1.4 }} disabled={coins < price} onPress={() => setPhase('spinning')} />
                </View>
                <Text style={{ color: '#BFB0C5', fontSize: 8, textAlign: 'center', marginTop: 8 }}>Монеты спишутся после подтверждения.</Text>
              </>
            ) : (
              <>
                <Text style={{ color: '#F3D99C', fontSize: 10, fontWeight: '900', letterSpacing: 2, textAlign: 'center' }}>LIGHT MUSIC CLUB · RADIO</Text>
                <Text style={{ color: '#FFF8ED', fontSize: 22, fontWeight: '900', marginTop: 5, textAlign: 'center' }}>
                  {phase === 'spinning' ? 'Поиск частоты…' : phase === 'decoding' ? 'Расшифровка сигнала…' : phase === 'showcase' ? `Награда ${Math.max(0, revealIndex + 1)} из ${pulls.length}` : phase === 'error' ? 'Сигнал прервался' : hasRewards ? 'Передача завершена!' : 'Помехи эфира'}
                </Text>

                <View style={{ width: 226, height: 226, alignItems: 'center', justifyContent: 'center', marginTop: 7 }}>
                  <Animated.View style={{ position: 'absolute', width: 216, height: 216, borderRadius: 108, borderWidth: 2, borderColor: isRevealing && currentPull?.type !== 'none' ? '#F6D783' : phase === 'spinning' ? '#C5A65E' : '#866C8E', borderStyle: 'dashed', transform: [{ rotate: rotation }] }}>
                    <View style={{ position: 'absolute', left: '46%', top: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFE5A2', borderWidth: 2, borderColor: '#604B61' }} />
                    <View style={{ position: 'absolute', right: 3, bottom: 33, width: 10, height: 10, borderRadius: 5, backgroundColor: '#F09BAA' }} />
                  </Animated.View>
                  <View style={{ position: 'absolute', width: 184, height: 184, borderRadius: 92, borderWidth: 1, borderColor: '#8F7793', backgroundColor: 'rgba(73, 53, 80, 0.7)' }} />
                  <Animated.View style={{ width: 150, height: 150, borderRadius: 75, backgroundColor: spotlightMember?.accent ? `${spotlightMember.accent}40` : '#51415A', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ scale: isRevealing ? revealScale : phase === 'spinning' ? pulseScale : 1 }], borderWidth: 2, borderColor: isRevealing && currentPull?.type !== 'none' ? '#F5D98F' : '#9B83A0' }}>
                    {isRevealing && spotlightMember ? (
                      <PixelCharacter memberId={spotlightMember.id} size={138} state="happy" reduceMotion />
                    ) : isRevealing && currentPull?.type === 'item' ? (
                      <Image source={ITEM_IMAGES[currentPull.assetKey || currentPull.itemId] || require('../../assets/items/placeholder.png')} style={{ width: 124, height: 124 }} resizeMode="contain" fadeDuration={0} />
                    ) : isRevealing ? (
                      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: currentPull?.type === 'none' ? '#B8A9BD' : '#FFE6A4', fontSize: 68, fontWeight: '900' }}>{rewardGlyph(currentPull)}</Text>
                        {currentPull?.type === 'none' ? <Text style={{ color: '#D9CCDE', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>NO SIGNAL</Text> : null}
                      </View>
                    ) : phase === 'spinning' ? (
                      <>
                        <PixelCharacter memberId={previewMember.id} size={130} state="idle" reduceMotion style={{ opacity: 0.2 }} />
                        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36, 25, 42, 0.52)' }}><Text style={{ color: '#FFF7E6', fontSize: 72, fontWeight: '900', textShadowColor: '#F3D582', textShadowRadius: 14 }}>?</Text></View>
                      </>
                    ) : phase === 'error' ? <Text style={{ fontSize: 64 }}>📡</Text> : <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 62 }}>📻</Text><Text style={{ color: '#F8DFA4', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>{phase === 'decoding' ? 'DECODING' : 'NO SIGNAL'}</Text></View>}
                  </Animated.View>
                  {isRevealing && guaranteed && currentPull?.type === 'character' ? <View style={{ position: 'absolute', left: -2, bottom: 17, backgroundColor: '#F5D98F', borderWidth: 2, borderColor: '#4A374E', paddingHorizontal: 8, paddingVertical: 5, transform: [{ rotate: '-7deg' }] }}><Text style={{ color: '#49364D', fontSize: 9, fontWeight: '900' }}>ГАРАНТИЯ</Text></View> : null}
                </View>

                {phase === 'spinning' ? <Text style={{ color: '#E6D9EA', fontSize: 11, marginTop: 2, textAlign: 'center' }}>Перебираем частоты · круток: {count}</Text>
                  : phase === 'decoding' ? <Text style={{ color: '#E6D9EA', fontSize: 11, marginTop: 2, textAlign: 'center' }}>Сигнал найден. Узнаём, что скрыто в эфире.</Text>
                    : phase === 'error' ? <Text style={{ color: '#F4DDE0', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 4 }}>{error}</Text>
                      : <>
                        {currentPull ? <Text numberOfLines={2} style={{ color: currentPull.type === 'none' ? '#DCCFE2' : '#FFF5E2', fontSize: 16, lineHeight: 21, fontWeight: '900', textAlign: 'center', marginTop: 1 }}>{rewardName(currentPull)}</Text> : null}
                        {currentPull?.type === 'item' ? <Text style={{ color: '#DCCFE2', fontSize: 9, textAlign: 'center', marginTop: 3 }}>Новый предмет уже в инвентаре</Text> : null}
                        {currentPull?.type === 'food' ? <Text style={{ color: '#DCCFE2', fontSize: 9, textAlign: 'center', marginTop: 3 }}>Добавлено в запас угощений клуба</Text> : null}
                        {currentPull?.type === 'coins' ? <Text style={{ color: '#DCCFE2', fontSize: 9, textAlign: 'center', marginTop: 3 }}>Дубликат предмета обменян на монеты</Text> : null}
                        {currentPull?.type === 'none' ? <Text style={{ color: '#DCCFE2', fontSize: 9, textAlign: 'center', marginTop: 3 }}>На этой частоте ничего не нашлось</Text> : null}
                      </>}

                <View style={{ width: '100%', marginTop: 12, height: 9, backgroundColor: '#59485F', borderWidth: 1, borderColor: '#A18BA4', overflow: 'hidden' }}>
                  <Animated.View style={{ height: '100%', width: progressWidth, backgroundColor: COLORS.gold }} />
                </View>
                {phase === 'spinning' ? <Text style={{ color: '#F1D990', fontSize: 10, fontWeight: '900', marginTop: 8, textAlign: 'center' }}>СИГНАЛ: {(88.1 + previewIndex * 1.7).toFixed(1)} FM · ПЕРЕБОР ЧАСТОТ</Text> : null}

                {phase === 'revealed' ? (
                  <>
                    {pulls.length > 1 ? (
                      <>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5, marginTop: 11 }}>
                          {pulls.map((pull, index) => (
                            <View key={`${index}-${pull.type}-${pull.memberId || pull.itemId || pull.foodId || ''}`} style={{ width: 57, height: 53, alignItems: 'center', justifyContent: 'center', backgroundColor: pull.type === 'none' ? '#403547' : '#514256', borderWidth: 1, borderColor: pull.type === 'none' ? '#625367' : '#A8919C' }}>
                              <Text style={{ fontSize: 18, color: '#FFE6A4' }}>{rewardGlyph(pull)}</Text>
                              <Text numberOfLines={1} style={{ color: '#E8DCEB', fontSize: 7, marginTop: 1, maxWidth: 52 }}>{rewardName(pull)}</Text>
                            </View>
                          ))}
                        </View>
                        <Text style={{ color: '#E6D9EA', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 9 }}>
                          Персонажи: {rewardCounts.character || 0} · предметы: {rewardCounts.item || 0} · еда: {rewardCounts.food || 0} · монеты за дубликаты: {result?.duplicateCoins || 0} · помехи: {rewardCounts.none || 0}
                        </Text>
                      </>
                    ) : null}
                    {guaranteed ? <Text style={{ color: '#F3D991', fontSize: 10, fontWeight: '900', marginTop: 6, textAlign: 'center' }}>СРАБОТАЛА ГАРАНТИЯ ПЕРСОНАЖА</Text> : null}
                    <Text style={{ color: '#E6D9EA', fontSize: 10, textAlign: 'center', marginTop: 6 }}>{result?.allCollected ? 'Весь состав клуба собран!' : `Гарантия: ${result?.pullsSinceCharacter || 0}/${GACHA_PITY_LIMIT} · использовано ${pulls.length} круток`}</Text>
                    <GameButton title="Продолжить" icon="♫" variant="gold" style={{ width: '100%', marginTop: 13 }} onPress={onClose} />
                  </>
                ) : phase === 'error' ? <GameButton title="Закрыть" variant="gold" style={{ width: '100%', marginTop: 13 }} onPress={onClose} />
                  : <View style={{ width: '100%', marginTop: 13, minHeight: 42, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#C8B8CE', fontSize: 10 }}>{phase === 'showcase' ? 'Открываем награды по очереди…' : 'Подожди, сигнал почти пойман…'}</Text></View>}
              </>
            )}
          </Animated.View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function ChanceRow({ label, chance, color }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 }}>
      <Text style={{ color: '#DCCFE2', fontSize: 9 }}>{label}</Text>
      <Text style={{ color, fontSize: 10, fontWeight: '900' }}>{Math.round(chance * 100)}%</Text>
    </View>
  );
}
