import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, Text, View } from 'react-native';
import PixelCharacter from './PixelCharacter';
import { GameButton, ProgressBar, useUiSound } from './ui';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, GACHA_CHARACTER_CHANCE, GACHA_PITY_LIMIT, GACHA_PULL_COST, MEMBERS } from '../utils/constants';

const MIN_SPIN_MS = 2850;

export default function GachaRevealModal({ visible, count, coins = 0, pityCount = 0, lockedMembers = [], onPull, onClose }) {
  const [phase, setPhase] = useState('confirm');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [previewIndex, setPreviewIndex] = useState(0);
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
      setPreviewIndex(Math.floor(Math.random() * MEMBERS.length));
      spin.setValue(0);
      pulse.setValue(0);
      progress.setValue(0);
      entrance.setValue(0.88);
      Animated.spring(entrance, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: true }).start();
    } else {
      setPhase('confirm');
      setResult(null);
      setError('');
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
    let tickCount = 0;
    let durationTimer;

    const spinLoop = Animated.loop(Animated.timing(spin, {
      toValue: 1,
      duration: 950,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    const pulseLoop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 430, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 430, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    spinLoop.start();
    pulseLoop.start();
    Animated.timing(progress, {
      toValue: 0.94,
      duration: MIN_SPIN_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const previewTimer = setInterval(() => {
      tickCount += 1;
      setPreviewIndex((index) => (index + 1) % MEMBERS.length);
      if (tickCount % 5 === 0) soundRef.current('click');
    }, 105);
    const minimumTime = new Promise((resolve) => { durationTimer = setTimeout(resolve, MIN_SPIN_MS); });
    const reveal = (drawResult) => {
      if (cancelled) return;
      clearInterval(previewTimer);
      spinLoop.stop();
      pulseLoop.stop();
      progress.stopAnimation();
      setResult(drawResult);
      setPhase('revealed');
    };

    if (!drawPromiseRef.current) drawPromiseRef.current = Promise.resolve().then(() => pullRef.current(count));
    Promise.all([drawPromiseRef.current, minimumTime])
      .then(([drawResult]) => reveal(drawResult))
      .catch(async (drawError) => {
        await minimumTime;
        if (cancelled) return;
        clearInterval(previewTimer);
        spinLoop.stop();
        pulseLoop.stop();
        setError(drawError.message || 'Не удалось настроить радио. Попробуй ещё раз.');
        setPhase('error');
      });

    return () => {
      cancelled = true;
      clearTimeout(durationTimer);
      clearInterval(previewTimer);
      spinLoop.stop();
      pulseLoop.stop();
      progress.stopAnimation();
      pulse.stopAnimation();
    };
  }, [visible, count, phase, spin, pulse, progress]);

  useEffect(() => {
    if (phase !== 'revealed') return undefined;
    soundRef.current(result?.unlockedMembers?.length ? 'unlock' : 'miss');
    pulse.setValue(0);
    const revealAnimation = Animated.sequence([
      Animated.spring(pulse, { toValue: 1.22, speed: 12, bounciness: 11, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, speed: 15, bounciness: 7, useNativeDriver: true }),
    ]);
    revealAnimation.start();
    return () => revealAnimation.stop();
  }, [phase, result, pulse]);

  useEffect(() => {
    if (phase === 'error') soundRef.current('miss');
  }, [phase]);

  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.05] });
  const revealScale = pulse.interpolate({ inputRange: [0, 1.22], outputRange: [0.78, 1.22], extrapolate: 'clamp' });
  const newMembers = (result?.unlockedMembers || []).map((member) => ({ ...MEMBERS.find((entry) => entry.id === member.id), ...member }));
  const guaranteed = result?.pulls?.some((draw) => draw.guaranteed && draw.memberId);
  const previewMember = MEMBERS[previewIndex] || MEMBERS[0];
  const mainMember = newMembers[0];
  const price = count * GACHA_PULL_COST;
  const remainingPity = Math.max(0, GACHA_PITY_LIMIT - pityCount);
  const guaranteedInBatch = count >= remainingPity;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { if (phase !== 'spinning') onClose?.(); }}>
      <View style={{ flex: 1, backgroundColor: 'rgba(24, 16, 31, 0.91)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 22 }}>
        <Animated.View style={{ width: '100%', maxWidth: 390, backgroundColor: '#33273D', borderWidth: 3, borderColor: '#D6B66F', paddingHorizontal: 18, paddingTop: 17, paddingBottom: 17, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 12, transform: [{ scale: entrance }] }}>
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

              <View style={{ height: 172, marginTop: 13, backgroundColor: '#493951', borderWidth: 1, borderColor: '#806B89', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <Animated.View style={{ position: 'absolute', width: 148, height: 148, borderRadius: 74, borderWidth: 2, borderStyle: 'dashed', borderColor: '#D6B66F', transform: [{ rotate: rotation }] }}>
                  <View style={{ position: 'absolute', top: -7, left: 64, width: 14, height: 14, borderRadius: 7, backgroundColor: '#FBE5A4' }} />
                </Animated.View>
                <View style={{ position: 'absolute', width: 119, height: 119, borderRadius: 60, borderWidth: 1, borderColor: '#9D86A3', backgroundColor: '#5D4865' }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 0 }}>
                  {lockedMembers.slice(0, 3).map((member, index) => (
                    <View key={member.id} style={{ width: 68, height: 102, marginHorizontal: -7, alignItems: 'center', justifyContent: 'center', backgroundColor: member.accent + '30', borderWidth: 1, borderColor: '#B79EBB', transform: [{ translateY: index === 1 ? -8 : 5 }, { rotate: index === 1 ? '0deg' : index === 0 ? '-7deg' : '7deg' }], opacity: index === 1 ? 0.9 : 0.64 }}>
                      <PixelCharacter memberId={member.id} size={66} state="idle" reduceMotion style={{ opacity: 0.38 }} />
                      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(42, 30, 49, 0.45)' }}><Text style={{ color: '#FFF3D2', fontSize: 31, fontWeight: '900' }}>?</Text></View>
                    </View>
                  ))}
                </View>
                <View style={{ position: 'absolute', right: 10, top: 10, backgroundColor: '#F3D99C', paddingHorizontal: 8, paddingVertical: 5, transform: [{ rotate: '4deg' }] }}><Text style={{ color: '#49364D', fontSize: 9, fontWeight: '900' }}>{count === 1 ? 'ОДНА КРУТКА' : 'ПАКЕТ ×10'}</Text></View>
              </View>

              <Text style={{ color: '#FFF8ED', fontSize: 19, fontWeight: '900', textAlign: 'center', marginTop: 13 }}>{count === 1 ? 'Включить радио?' : 'Поймать волну ×10?'}</Text>
              <Text style={{ color: '#DCCFE2', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 4 }}>Среди помех может скрываться новая участница клуба.</Text>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 13 }}>
                <View style={{ flex: 1, backgroundColor: '#4A3A52', borderWidth: 1, borderColor: '#8A7691', padding: 10 }}>
                  <Text style={{ color: '#CDBFD2', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>СТОИМОСТЬ</Text>
                  <Text style={{ color: '#F7D98E', fontSize: 18, fontWeight: '900', marginTop: 3 }}>◉ {price}</Text>
                  <Text style={{ color: '#DCCFE2', fontSize: 9, marginTop: 1 }}>монет максимум</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: '#4A3A52', borderWidth: 1, borderColor: '#8A7691', padding: 10 }}>
                  <Text style={{ color: '#CDBFD2', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>ТВОЙ БАЛАНС</Text>
                  <Text style={{ color: '#FFF8ED', fontSize: 18, fontWeight: '900', marginTop: 3 }}>◉ {coins}</Text>
                  <Text style={{ color: '#DCCFE2', fontSize: 9, marginTop: 1 }}>{count === 1 ? 'останется' : 'мин. остаток'} {Math.max(0, coins - price)}</Text>
                </View>
              </View>

              <View style={{ marginTop: 10, padding: 10, backgroundColor: '#44364B', borderLeftWidth: 3, borderLeftColor: '#E6C879' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: '#FFF5E1', fontSize: 10, fontWeight: '900' }}>Шанс персонажа</Text>
                  <Text style={{ color: '#F3D991', fontSize: 12, fontWeight: '900' }}>{GACHA_CHARACTER_CHANCE * 100}%</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 7, marginBottom: 4 }}>
                  <Text style={{ color: '#DCCFE2', fontSize: 9 }}>Гарантия</Text>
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
                {phase === 'spinning' ? 'Настраиваем частоту…' : phase === 'error' ? 'Сигнал прервался' : newMembers.length ? 'Есть новый сигнал!' : 'Частота ускользнула'}
              </Text>

              <View style={{ width: 236, height: 236, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
                <Animated.View style={{ position: 'absolute', width: 222, height: 222, borderRadius: 111, borderWidth: 2, borderColor: phase === 'spinning' ? '#C5A65E' : newMembers.length ? '#F6D783' : '#866C8E', borderStyle: 'dashed', transform: [{ rotate: rotation }] }}>
                  <View style={{ position: 'absolute', left: '46%', top: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFE5A2', borderWidth: 2, borderColor: '#604B61' }} />
                  <View style={{ position: 'absolute', right: 3, bottom: 33, width: 10, height: 10, borderRadius: 5, backgroundColor: '#F09BAA' }} />
                </Animated.View>
                <View style={{ position: 'absolute', width: 188, height: 188, borderRadius: 94, borderWidth: 1, borderColor: '#8F7793', backgroundColor: 'rgba(73, 53, 80, 0.7)' }} />

                <Animated.View style={{ width: 154, height: 154, borderRadius: 77, backgroundColor: mainMember?.accent ? `${mainMember.accent}40` : '#51415A', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ scale: phase === 'spinning' ? pulseScale : revealScale }], borderWidth: 2, borderColor: mainMember ? '#F5D98F' : '#9B83A0' }}>
                  {phase === 'revealed' && mainMember ? (
                    <PixelCharacter memberId={mainMember.id} size={140} state="happy" reduceMotion />
                  ) : phase === 'spinning' ? (
                    <>
                      <PixelCharacter memberId={previewMember.id} size={132} state="idle" reduceMotion style={{ opacity: 0.2 }} />
                      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36, 25, 42, 0.52)' }}>
                        <Text style={{ color: '#FFF7E6', fontSize: 72, fontWeight: '900', textShadowColor: '#F3D582', textShadowRadius: 14 }}>?</Text>
                      </View>
                    </>
                  ) : phase === 'error' ? (
                    <Text style={{ fontSize: 64 }}>📡</Text>
                  ) : (
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 66 }}>〰️</Text>
                      <Text style={{ color: '#F8DFA4', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>NO SIGNAL</Text>
                    </View>
                  )}
                </Animated.View>

                {phase === 'revealed' && newMembers.length > 1 ? (
                  <View style={{ position: 'absolute', right: -2, top: 19, backgroundColor: '#F5D98F', borderWidth: 2, borderColor: '#4A374E', paddingHorizontal: 8, paddingVertical: 5, transform: [{ rotate: '7deg' }] }}><Text style={{ color: '#49364D', fontSize: 10, fontWeight: '900' }}>+{newMembers.length - 1}</Text></View>
                ) : null}
                {phase === 'revealed' && guaranteed ? (
                  <View style={{ position: 'absolute', left: -3, bottom: 19, backgroundColor: '#F5D98F', borderWidth: 2, borderColor: '#4A374E', paddingHorizontal: 8, paddingVertical: 5, transform: [{ rotate: '-7deg' }] }}><Text style={{ color: '#49364D', fontSize: 9, fontWeight: '900' }}>ГАРАНТИЯ</Text></View>
                ) : null}
              </View>

              {phase === 'spinning' ? (
                <>
                  <Text style={{ color: '#E6D9EA', fontSize: 11, marginTop: 3, textAlign: 'center' }}>Поиск участницы · круток: {count}</Text>
                  <View style={{ width: '100%', marginTop: 13, height: 10, backgroundColor: '#59485F', borderWidth: 1, borderColor: '#A18BA4', overflow: 'hidden' }}>
                    <Animated.View style={{ height: '100%', width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), backgroundColor: COLORS.gold }} />
                  </View>
                  <Text style={{ color: '#F1D990', fontSize: 10, fontWeight: '900', marginTop: 9, textAlign: 'center' }}>СИГНАЛ: {`${(88.1 + previewIndex * 1.7).toFixed(1)} FM`} · ШАНС {GACHA_CHARACTER_CHANCE * 100}%</Text>
                </>
              ) : phase === 'error' ? (
                <Text style={{ color: '#F4DDE0', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 4 }}>{error}</Text>
              ) : (
                <>
                  {mainMember ? <Text style={{ color: '#FFF5E2', fontSize: 17, fontWeight: '900', textAlign: 'center', marginTop: 3 }}>{mainMember.name}</Text> : <Text style={{ color: '#DCCFE2', fontSize: 12, fontWeight: '900', textAlign: 'center', marginTop: 3 }}>В этот раз без новой участницы</Text>}
                  {newMembers.length > 1 ? <Text style={{ color: '#E9DDF0', fontSize: 10, textAlign: 'center', marginTop: 4 }}>{newMembers.slice(1).map((member) => member.shortName || member.name).join(' · ')}</Text> : null}
                  {guaranteed ? <Text style={{ color: '#F3D991', fontSize: 10, fontWeight: '900', marginTop: 5, textAlign: 'center' }}>СРАБОТАЛА ГАРАНТИЯ</Text> : null}
                  <Text style={{ color: '#E6D9EA', fontSize: 10, textAlign: 'center', marginTop: 7 }}>{result?.allCollected ? 'Весь состав клуба собран!' : `Гарантия: ${result?.pullsSinceCharacter || 0}/${GACHA_PITY_LIMIT} · использовано ${result?.pulls?.length || 0} круток`}</Text>
                </>
              )}

              {phase !== 'spinning' ? <GameButton title={phase === 'error' ? 'Закрыть' : 'Продолжить'} icon={phase === 'error' ? '×' : '♫'} variant="gold" style={{ width: '100%', marginTop: 15 }} onPress={onClose} /> : <View style={{ width: '100%', marginTop: 15, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#C8B8CE', fontSize: 10 }}>Не переключай частоту…</Text></View>}
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}
