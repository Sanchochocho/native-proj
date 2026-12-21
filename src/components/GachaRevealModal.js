import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { IconText } from './Icon';
import { GameButton, ProgressBar, useUiSound } from './ui';
import { BigButton } from '../arcade/ArcadeResult';
import {
  COLORS, GACHA_BACKGROUND_CHANCE, GACHA_CHARACTER_CHANCE, GACHA_FOOD_CHANCE, GACHA_ITEM_CHANCE, GACHA_PITY_LIMIT, GACHA_PULL_COST,
} from '../utils/constants';
import {
  FLASH, NIGHT, NightSky, PrizeReveal, Radio, REEL_HEIGHT, ShowcaseReel, SLOT_GRID_HEIGHT, SlotGrid, StaticNoise, TunerReel,
} from '../gacha/GachaFx';
import { isHighlight, PRIZE_KINDS, slotStopTimes, summarize, toPrize } from '../gacha/prizes';

const CHARGE_MS = 950;
const HIGHLIGHT_MS = 3000;
const TITLES = {
  confirm: 'Радио клуба', charging: 'Ловим волну…', spinning: 'Настраиваемся…', highlight: 'Редкий сигнал!', error: 'Сигнал прервался',
};
const CHANCES = [
  ['character', 'Новая участница', GACHA_CHARACTER_CHANCE],
  ['background', 'Фон для комнаты', GACHA_BACKGROUND_CHANCE],
  ['item', 'Предмет из магазина', GACHA_ITEM_CHANCE],
  ['food', 'Угощение для клуба', GACHA_FOOD_CHANCE],
];

// confirm → charging → spinning → (highlight, ×10 only) → revealed, or error.
// The pull itself is saved while the radio is charging: the animation only
// shows a result that the player already owns, so it can be skipped any time.
export default function GachaRevealModal({ visible, count, coins = 0, pityCount = 0, reduceMotion = false, onPull, onClose }) {
  const [phase, setPhase] = useState('confirm');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [settled, setSettled] = useState(0); // stopped windows of a 10-pull
  const [highlight, setHighlight] = useState(0);
  const [frequency, setFrequency] = useState(0);
  const runRef = useRef(0);
  const flash = useRef(new Animated.Value(0)).current;
  const sound = useUiSound();
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const { width: screenWidth } = useWindowDimensions();
  const panelWidth = Math.min(screenWidth - 28, 420);
  const windowWidth = panelWidth - 34; // radio body: borders and padding

  const single = count === 1;
  const price = count * GACHA_PULL_COST;
  const prizes = useMemo(() => (result?.pulls || []).map(toPrize), [result]);
  const highlights = useMemo(() => (single ? [] : prizes.filter(isHighlight)), [single, prizes]);
  const remainingPity = Math.max(0, GACHA_PITY_LIMIT - pityCount);

  useEffect(() => {
    runRef.current += 1;
    setPhase('confirm');
    setResult(null);
    setError('');
    const ref = runRef;
    return () => { ref.current += 1; };
  }, [visible, count]);

  const start = async () => {
    runRef.current += 1;
    const run = runRef.current;
    setResult(null);
    setError('');
    setSettled(0);
    setHighlight(0);
    setPhase('charging');
    soundRef.current('charge');
    const warmUp = new Promise((resolve) => { setTimeout(resolve, reduceMotion ? 0 : CHARGE_MS); });
    try {
      const [drawn] = await Promise.all([Promise.resolve().then(() => onPull(count)), warmUp]);
      if (runRef.current !== run) return;
      setResult(drawn);
      if (reduceMotion) setSettled(drawn.pulls.length);
      setPhase(reduceMotion ? 'revealed' : 'spinning');
    } catch (drawError) {
      await warmUp;
      if (runRef.current !== run) return;
      setError(drawError.message || 'Не удалось настроить радио. Попробуй ещё раз.');
      setPhase('error');
      soundRef.current('miss');
    }
  };

  // Flash and sound of a prize shown on its own.
  const shownPrize = phase === 'highlight' ? highlights[highlight] : phase === 'revealed' && single ? prizes[0] : null;
  useEffect(() => {
    if (!shownPrize) return;
    soundRef.current(PRIZE_KINDS[shownPrize.kind].sound);
    if (reduceMotion || shownPrize.kind === 'none') return;
    flash.setValue(0);
    Animated.timing(flash, { toValue: 1, duration: 520, useNativeDriver: true }).start();
  }, [shownPrize, flash, reduceMotion]);

  // Windows of a 10-pull stop one by one.
  useEffect(() => {
    if (phase !== 'spinning' || single || !prizes.length) return undefined;
    const times = slotStopTimes(prizes);
    const timers = times.map((time, index) => setTimeout(() => {
      setSettled(index + 1);
      const { kind } = prizes[index];
      soundRef.current(kind === 'none' ? 'reel' : isHighlight(prizes[index]) ? 'star' : PRIZE_KINDS[kind].sound);
    }, time));
    timers.push(setTimeout(() => setPhase(prizes.some(isHighlight) ? 'highlight' : 'revealed'), times[times.length - 1] + 750));
    return () => timers.forEach(clearTimeout);
  }, [phase, single, prizes]);

  const nextHighlight = useCallback(() => {
    if (highlight + 1 < highlights.length) setHighlight(highlight + 1);
    else setPhase('revealed');
  }, [highlight, highlights.length]);
  useEffect(() => {
    if (phase !== 'highlight') return undefined;
    const timer = setTimeout(nextHighlight, HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [phase, nextHighlight]);

  const onTick = useCallback((progress) => {
    soundRef.current('reel');
    setFrequency(progress);
  }, []);
  const onReelDone = useCallback(() => setPhase('revealed'), []);

  const skip = () => {
    setSettled(prizes.length);
    setPhase('revealed');
  };
  const requestClose = () => {
    if (phase === 'spinning' || phase === 'highlight') skip();
    else if (phase !== 'charging') onClose?.();
  };

  const led = phase === 'confirm' ? (single ? '1 КРУТКА' : 'СЕРИЯ ×10')
    : phase === 'charging' ? '~ ~ ~'
      : phase === 'error' ? 'НЕТ СИГНАЛА'
        : phase === 'spinning' && single ? `${(88 + frequency * 19.7).toFixed(1)} FM`
          : phase === 'spinning' ? `ПОЙМАНО ${settled}/${prizes.length}` : 'ON AIR';
  const title = phase !== 'revealed' ? TITLES[phase]
    : single ? (prizes[0].kind === 'none' ? 'Только помехи' : 'Сигнал пойман!')
      : prizes.every((prize) => prize.kind === 'none') ? 'Только помехи' : 'Улов эфира';
  const showRadio = !shownPrize;
  const canRepeat = phase === 'revealed' && !result?.allCollected && coins >= price;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={requestClose}>
      <View style={{ flex: 1, backgroundColor: NIGHT.bg }}>
        <NightSky still={reduceMotion} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 34 }} showsVerticalScrollIndicator={false}>
          <View style={{ width: panelWidth, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: NIGHT.gold, fontSize: 11, fontWeight: '900', letterSpacing: 2 }}>LIGHT MUSIC CLUB · RADIO</Text>
                <Text testID="gacha-title" style={{ color: NIGHT.cream, fontSize: 25, fontWeight: '900', marginTop: 2 }}>{title}</Text>
              </View>
              {phase === 'confirm' || phase === 'revealed' || phase === 'error' ? (
                <Pressable testID="gacha-close" accessibilityRole="button" accessibilityLabel="Закрыть" onPress={onClose} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 12, borderWidth: 2, borderColor: '#6F5A7C', backgroundColor: '#2A1C36', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={22} color={NIGHT.cream} /></Pressable>
              ) : null}
            </View>

            {showRadio ? (
              <Radio on={phase === 'charging' || phase === 'spinning'} led={led} still={reduceMotion} glow={phase === 'spinning' && !single && isHighlight(prizes[settled]) ? '#FFF3C9' : undefined}>
                {phase === 'confirm' ? <ShowcaseReel width={windowWidth} still={reduceMotion} />
                  : phase === 'charging' || phase === 'error' ? <StaticNoise height={single ? REEL_HEIGHT : SLOT_GRID_HEIGHT} still={reduceMotion || phase === 'error'} />
                    : single ? <TunerReel prize={prizes[0]} width={windowWidth} onTick={onTick} onDone={onReelDone} />
                      : <SlotGrid prizes={prizes} width={windowWidth} settled={phase === 'revealed' ? prizes.length : settled} still={reduceMotion} open={phase === 'revealed'} />}
              </Radio>
            ) : (
              <Pressable disabled={phase !== 'highlight'} onPress={nextHighlight}>
                <PrizeReveal key={`${phase}-${highlight}`} prize={shownPrize} width={panelWidth} still={reduceMotion} />
              </Pressable>
            )}

            {phase === 'confirm' ? (
              <>
                <View style={{ borderRadius: 14, padding: 13, gap: 7, backgroundColor: '#241731', borderWidth: 2, borderColor: '#4B3758' }}>
                  <Text style={{ color: NIGHT.cream, fontSize: 13, fontWeight: '900' }}>Шансы за каждую крутку</Text>
                  {CHANCES.map(([kind, label, chance]) => (
                    <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: PRIZE_KINDS[kind].color }} />
                      <Text style={{ flex: 1, color: NIGHT.soft, fontSize: 12 }}>{label}</Text>
                      <Text style={{ color: PRIZE_KINDS[kind].color, fontSize: 13, fontWeight: '900' }}>{Math.round(chance * 100)}%</Text>
                    </View>
                  ))}
                  <View style={{ marginTop: 4, gap: 5 }}>
                    <Text style={{ color: NIGHT.soft, fontSize: 11 }}>{count >= remainingPity ? 'Участница гарантирована в этой попытке!' : `До гарантии участницы: ${remainingPity} из ${GACHA_PITY_LIMIT}`}</Text>
                    <ProgressBar value={(pityCount / GACHA_PITY_LIMIT) * 100} color={COLORS.gold} track="#3A2947" height={9} />
                  </View>
                </View>
                <BigButton testID="gacha-start" title={`${single ? 'Крутить' : 'Крутить ×10'} · ${price} монет`} icon="sparkle" disabled={coins < price} onPress={() => { start(); }} />
                <Text style={{ color: NIGHT.soft, fontSize: 11, textAlign: 'center' }}>{`Баланс: ${coins} · останется ${Math.max(0, coins - price)}`}</Text>
              </>
            ) : null}

            {phase === 'spinning' || phase === 'highlight' ? (
              <Pressable testID="gacha-skip" accessibilityRole="button" onPress={skip} hitSlop={8} style={{ alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 11 }}>
                <IconText icon="skip" after size={16} style={{ color: NIGHT.soft, fontSize: 13, fontWeight: '900' }}>Пропустить</IconText>
              </Pressable>
            ) : null}

            {phase === 'error' ? (
              <>
                <Text style={{ color: NIGHT.cream, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{error}</Text>
                <BigButton testID="gacha-continue" title="Закрыть" icon="close" onPress={onClose} />
              </>
            ) : null}

            {phase === 'revealed' ? (
              <>
                {single ? null : (
                  <View testID="gacha-summary" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>
                    {summarize(prizes, result.duplicateCoins).map((group) => (
                      <View key={group.kind} style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: 9, borderWidth: 2, borderColor: PRIZE_KINDS[group.kind].color, backgroundColor: PRIZE_KINDS[group.kind].tile }}>
                        <Text style={{ color: NIGHT.cream, fontSize: 12, fontWeight: '900' }}>{`${group.name} ${group.count}`}</Text>
                      </View>
                    ))}
                  </View>
                )}
                <Text style={{ color: NIGHT.soft, fontSize: 11, textAlign: 'center' }}>{result.allCollected ? 'Весь состав клуба собран!' : `Гарантия участницы: ${result.pullsSinceCharacter}/${GACHA_PITY_LIMIT} · баланс ${coins}`}</Text>
                <BigButton testID="gacha-continue" title="Забрать" icon="notes" onPress={onClose} />
                {canRepeat ? <GameButton title={`Крутить ещё${single ? '' : ' ×10'} · ${price} монет`} variant="soft" onPress={() => { start(); }} /> : null}
              </>
            ) : null}
          </View>
        </ScrollView>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFF6DD', opacity: flash.interpolate(FLASH) }} />
      </View>
    </Modal>
  );
}
