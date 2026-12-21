// Animated parts of the Club Radio: the radio itself, the prize reels and the
// prize reveal. Everything moves on the native thread (transform / opacity).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Text, View } from 'react-native';
import Icon from '../components/Icon';
import { ICONS } from '../utils/icons';
import PixelCharacter from '../components/PixelCharacter';
import { getItemImage, getItemThumbnail } from '../utils/itemImages';
import { buildReel, isHighlight, PRIZE_KINDS, reelTickTimes, SHOWCASE } from './prizes';

export const NIGHT = {
  bg: '#150D1F', window: '#0F0917', body: '#6B4569', bodyLight: '#8A5F86', bodyDark: '#2A1A33',
  gold: '#F2CF7E', cream: '#FFF6E8', soft: '#CDBDD8', led: '#FFC15A',
};

// Opacity of a flash driven from 0 to 1. Both ends are transparent, so an
// interrupted animation can never leave the screen covered.
export const FLASH = { inputRange: [0, 0.03, 1], outputRange: [0, 0.95, 0] };

// 0 → 1 forever; with `alternate` it goes back and forth.
function useLoop(duration, { still = false, alternate = false, rest = 0 } = {}) {
  const value = useRef(new Animated.Value(rest)).current;
  useEffect(() => {
    if (still) { value.setValue(rest); return undefined; }
    const to = (toValue) => Animated.timing(value, {
      toValue, duration, easing: alternate ? Easing.inOut(Easing.sin) : Easing.linear, useNativeDriver: true,
    });
    value.setValue(0);
    const loop = Animated.loop(alternate ? Animated.sequence([to(1), to(0)]) : to(1));
    loop.start();
    return () => loop.stop();
  }, [value, duration, still, alternate, rest]);
  return value;
}

// Repeatable pseudo-random numbers: the sky must not jump on every render.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// ---- night sky ------------------------------------------------------------

export function NightSky({ still }) {
  const loops = [useLoop(1700, { still, alternate: true, rest: 0.6 }), useLoop(2600, { still, alternate: true, rest: 0.4 }), useLoop(3500, { still, alternate: true, rest: 0.8 })];
  const stars = useMemo(() => {
    const random = seeded(77);
    return Array.from({ length: 34 }, (_, index) => ({
      left: `${random() * 100}%`, top: `${random() * 100}%`, size: 2 + random() * 3, loop: index % 3,
      color: ['#FFE9B0', '#FFB7DC', '#C9B8FF'][Math.floor(random() * 3)],
    }));
  }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      {stars.map((star, index) => (
        <Animated.View key={index} style={{ position: 'absolute', left: star.left, top: star.top, width: star.size, height: star.size, borderRadius: star.size, backgroundColor: star.color, opacity: loops[star.loop].interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.95] }) }} />
      ))}
    </View>
  );
}

// ---- the radio ------------------------------------------------------------

function RadioWaves({ on, still }) {
  const wave = useLoop(1800, { still: still || !on });
  if (still || !on) return null;
  return [0, 1, 2].map((index) => {
    const shifted = Animated.modulo(Animated.add(wave, index / 3), 1);
    return (
      <Animated.View
        key={index}
        style={{
          position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: NIGHT.gold,
          opacity: shifted.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.8, 0] }),
          transform: [{ scale: shifted.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1.9] }) }],
        }}
      />
    );
  });
}

function Speaker({ beat }) {
  return (
    <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: NIGHT.bodyDark, borderWidth: 3, borderColor: NIGHT.bodyLight, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#A67CA2', backgroundColor: '#43294A', alignItems: 'center', justifyContent: 'center', transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.12] }) }] }}>
        <View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: NIGHT.gold }} />
      </Animated.View>
    </View>
  );
}

function Equalizer({ on, still }) {
  const loops = [useLoop(230, { still: still || !on, alternate: true, rest: 0.1 }), useLoop(310, { still: still || !on, alternate: true, rest: 0.2 }), useLoop(400, { still: still || !on, alternate: true, rest: 0.05 })];
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 3, height: 16 }}>
      {Array.from({ length: 13 }, (_, index) => (
        <Animated.View key={index} style={{ width: 4, height: 16, borderRadius: 1, backgroundColor: index % 3 === 0 ? '#FF8FC7' : index % 3 === 1 ? NIGHT.led : '#B79CFF', transform: [{ scaleY: loops[(index * 2) % 3].interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] }) }] }} />
      ))}
    </View>
  );
}

// `on`: music is playing; `led`: text on the small screen; `glow`: colour of
// the window frame.
export function Radio({ on, led, glow = '#E3BE6C', still, children }) {
  const beat = useLoop(on ? 240 : 900, { still, alternate: true, rest: 0.3 });
  const turn = useLoop(on ? 1500 : 12000, { still });
  const blink = useLoop(on ? 180 : 1100, { still, alternate: true, rest: 1 });
  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      <View style={{ width: '100%', height: 58 }}>
        <View style={{ position: 'absolute', right: 56, bottom: -6, width: 5, height: 60, borderRadius: 3, backgroundColor: '#B9A6BF', transform: [{ rotate: '20deg' }] }} />
        <View style={{ position: 'absolute', right: 41, top: 0, width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
          <RadioWaves on={on} still={still} />
          <Animated.View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: '#FF7C9C', opacity: blink.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }} />
        </View>
        <View style={{ position: 'absolute', left: '26%', right: '34%', bottom: -5, height: 22, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderWidth: 5, borderBottomWidth: 0, borderColor: NIGHT.bodyDark }} />
      </View>
      <View style={{ width: '100%', backgroundColor: NIGHT.body, borderRadius: 22, borderWidth: 4, borderBottomWidth: 11, borderColor: NIGHT.bodyDark, padding: 10, gap: 10 }}>
        <View style={{ position: 'absolute', left: 14, right: 14, top: 3, height: 3, borderRadius: 2, backgroundColor: NIGHT.bodyLight }} />
        <View style={{ borderRadius: 12, borderWidth: 3, borderColor: glow, backgroundColor: NIGHT.window, overflow: 'hidden' }}>{children}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Speaker beat={beat} />
          <View style={{ flex: 1, borderRadius: 8, borderWidth: 2, borderColor: NIGHT.bodyDark, backgroundColor: '#1C1208', paddingVertical: 6, gap: 4 }}>
            <Text testID="radio-led" numberOfLines={1} style={{ color: NIGHT.led, fontSize: 13, fontWeight: '900', letterSpacing: 1.5, textAlign: 'center' }}>{led}</Text>
            <Equalizer on={on} still={still} />
          </View>
          <Animated.View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: NIGHT.gold, borderWidth: 4, borderColor: NIGHT.bodyDark, alignItems: 'center', transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <View style={{ width: 5, height: 17, borderRadius: 3, marginTop: 3, backgroundColor: NIGHT.bodyDark }} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

// ---- prize cards and reels ------------------------------------------------

export function PrizeArt({ prize, size }) {
  if (prize.kind === 'background') {
    return <Image source={getItemThumbnail(prize.assetKey)} style={{ width: size * 1.35, height: size * 0.85, borderRadius: 4, borderWidth: 2, borderColor: '#FFE3F2' }} resizeMode="cover" fadeDuration={0} />;
  }
  if (prize.assetKey) return <Image source={getItemThumbnail(prize.assetKey)} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;
  if (prize.kind === 'character') return <Text style={{ color: PRIZE_KINDS.character.color, fontSize: size * 0.85, lineHeight: size * 1.05, fontWeight: '900' }}>?</Text>;
  return <Icon name={prize.icon} size={Math.round(size * 0.86)} />;
}

const CARD = 92;
const GAP = 8;
const STEP = CARD + GAP;
export const REEL_HEIGHT = 136;

function ReelCard({ prize, scale }) {
  const look = PRIZE_KINDS[prize.kind];
  return (
    <Animated.View style={{ width: CARD, height: 106, marginRight: GAP, borderRadius: 10, backgroundColor: look.tile, borderWidth: 2, borderColor: look.color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: scale ? [{ scale }] : undefined }}>
      <PrizeArt prize={prize} size={56} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 7, backgroundColor: look.color }} />
    </Animated.View>
  );
}

// Dark edges and the golden needle above a reel.
function ReelWindow({ width, children, still, showNeedle = true }) {
  const glow = useLoop(620, { still, alternate: true, rest: 1 });
  const shade = [0.85, 0.6, 0.35, 0.15];
  const band = Math.max(12, width * 0.055);
  return (
    <View style={{ height: REEL_HEIGHT, justifyContent: 'center', overflow: 'hidden' }}>
      {children}
      {shade.map((opacity, index) => (
        <React.Fragment key={opacity}>
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: index * band, width: band, backgroundColor: NIGHT.window, opacity }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, right: index * band, width: band, backgroundColor: NIGHT.window, opacity }} />
        </React.Fragment>
      ))}
      {showNeedle ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: width / 2 - 12, width: 24, alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: NIGHT.gold }} />
          <Animated.View style={{ position: 'absolute', top: 6, bottom: 6, width: 4, borderRadius: 2, backgroundColor: '#FFF3C9', opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.95] }) }} />
          <View style={{ borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: NIGHT.gold }} />
        </View>
      ) : null}
    </View>
  );
}

// Prizes slowly drifting by while the player decides.
export function ShowcaseReel({ width, still }) {
  const drift = useLoop(SHOWCASE.length * 1500, { still });
  return (
    <ReelWindow width={width} still={still} showNeedle={false}>
      <Animated.View style={{ flexDirection: 'row', width: STEP * SHOWCASE.length * 2, transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -STEP * SHOWCASE.length] }) }] }}>
        {[...SHOWCASE, ...SHOWCASE].map((prize, index) => <ReelCard key={index} prize={prize} />)}
      </Animated.View>
    </ReelWindow>
  );
}

// Radio static while the station is warming up.
export function StaticNoise({ height, still }) {
  const flicker = useLoop(90, { still, alternate: true, rest: 0.5 });
  const slide = useLoop(700, { still });
  const lines = useMemo(() => {
    const random = seeded(19);
    return Array.from({ length: 16 }, () => ({ top: `${random() * 100}%`, height: 1 + random() * 5, opacity: 0.15 + random() * 0.5 }));
  }, []);
  return (
    <View style={{ height, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: flicker.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }), transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-14, 14] }) }] }}>
        {lines.map((line, index) => <View key={index} style={{ position: 'absolute', left: 0, right: 0, top: line.top, height: line.height, opacity: line.opacity, backgroundColor: ['#B79CFF', '#FF8FC7', '#FFE9B0'][index % 3] }} />)}
      </Animated.View>
      <Icon name="dish" size={56} />
    </View>
  );
}

const REEL_CARDS = 46;
const WIN_INDEX = 41;
const START_INDEX = 2;
export const REEL_MS = 5400;
const SETTLE_MS = 420;
const REEL_EASING = Easing.bezier(0.16, 0.62, 0.1, 1);

// One long reel that slows down and stops on the prize, like tuning to a wave.
export const TunerReel = React.memo(function TunerReel({ prize, width, onTick, onDone }) {
  const scroll = useRef(new Animated.Value(START_INDEX * STEP)).current;
  const callbacks = useRef({});
  callbacks.current = { onTick, onDone };
  const [cards] = useState(() => buildReel(prize, { length: REEL_CARDS, winIndex: WIN_INDEX }));

  useEffect(() => {
    const from = START_INDEX * STEP;
    // Stops a little off-centre, then slides exactly onto the prize.
    const stop = WIN_INDEX * STEP + (Math.random() - 0.5) * CARD * 0.7;
    const ticks = reelTickTimes({ distance: stop - from, step: STEP, duration: REEL_MS, easing: REEL_EASING })
      .map((time) => setTimeout(() => callbacks.current.onTick?.(time / REEL_MS), time));
    const spin = Animated.sequence([
      Animated.timing(scroll, { toValue: stop, duration: REEL_MS, easing: REEL_EASING, useNativeDriver: true }),
      Animated.timing(scroll, { toValue: WIN_INDEX * STEP, duration: SETTLE_MS, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
    ]);
    spin.start();
    const done = setTimeout(() => callbacks.current.onDone?.(), REEL_MS + SETTLE_MS + 260);
    return () => { ticks.forEach(clearTimeout); clearTimeout(done); spin.stop(); };
  }, [scroll]);

  const centre = width / 2 - CARD / 2;
  const total = REEL_CARDS * STEP;
  return (
    <ReelWindow width={width}>
      <Animated.View style={{ flexDirection: 'row', width: total, transform: [{ translateX: scroll.interpolate({ inputRange: [0, total], outputRange: [centre, centre - total] }) }] }}>
        {cards.map((card, index) => (
          <ReelCard key={index} prize={card} scale={scroll.interpolate({ inputRange: [(index - 1.5) * STEP, index * STEP, (index + 1.5) * STEP], outputRange: [0.8, 1.12, 0.8], extrapolate: 'clamp' })} />
        ))}
      </Animated.View>
    </ReelWindow>
  );
});

// ---- ten windows ----------------------------------------------------------

const SLOT_HEIGHT = 84;
const SLOT_GAP = 6;
export const SLOT_GRID_HEIGHT = SLOT_HEIGHT * 2 + SLOT_GAP * 3;
const BLUR_TILES = [1, 3, 0, 2, 5].map((index) => SHOWCASE[index]);

function Slot({ prize, width, stopped, tense, order, still, open }) {
  const roll = useRef(new Animated.Value(0)).current;
  const land = useRef(new Animated.Value(still ? 1 : 0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const shake = useLoop(70, { still: still || !tense, alternate: true, rest: 0.5 });
  const look = PRIZE_KINDS[prize.kind];
  // Who was found stays a secret until her own reveal.
  const secret = prize.kind === 'character' && !open;
  const name = secret ? '???' : prize.name;
  const artSize = Math.min(40, width * 0.64);

  useEffect(() => {
    if (stopped || still) return undefined;
    roll.setValue(0);
    const loop = Animated.loop(Animated.timing(roll, { toValue: 1, duration: tense ? 330 : 470 + (order % 4) * 40, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [roll, stopped, tense, order, still]);

  useEffect(() => {
    if (!stopped) { if (!still) land.setValue(0); return; }
    if (still) { land.setValue(1); return; }
    Animated.spring(land, { toValue: 1, speed: 15, bounciness: 13, useNativeDriver: true }).start();
    shine.setValue(0);
    Animated.timing(shine, { toValue: 1, duration: 520, useNativeDriver: true }).start();
  }, [stopped, still, land, shine]);

  return (
    <Animated.View
      testID={`slot-${order}`}
      accessibilityLabel={stopped ? name : 'Крутится'}
      style={{
        width, height: SLOT_HEIGHT, borderRadius: 9, overflow: 'hidden', alignItems: 'center', borderWidth: 2,
        backgroundColor: stopped ? look.tile : '#1D1328', borderColor: stopped ? look.color : tense ? NIGHT.gold : '#4B3758',
        transform: [{ translateX: shake.interpolate({ inputRange: [0, 1], outputRange: [-2, 2] }) }, { scale: tense ? 1.07 : 1 }],
      }}
    >
      {stopped ? (
        <Animated.View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: land.interpolate({ inputRange: [0, 1], outputRange: [-SLOT_HEIGHT, 0] }) }] }}>
          {prize.memberId && !secret ? <PixelCharacter memberId={prize.memberId} size={artSize + 8} state="happy" reduceMotion /> : <PrizeArt prize={prize} size={artSize} />}
          <Text numberOfLines={2} style={{ color: look.color, fontSize: 8, lineHeight: 10, fontWeight: '900', textAlign: 'center', marginTop: 4, maxWidth: width - 6 }}>{name}</Text>
        </Animated.View>
      ) : (
        <Animated.View style={{ position: 'absolute', top: -SLOT_HEIGHT * 5, opacity: 0.75, transform: [{ translateY: roll.interpolate({ inputRange: [0, 1], outputRange: [0, SLOT_HEIGHT * 5] }) }] }}>
          {Array.from({ length: 6 }, (_, index) => {
            const tile = BLUR_TILES[(index + order + (order > 4 ? 2 : 0)) % BLUR_TILES.length];
            return <View key={index} style={{ height: SLOT_HEIGHT, width, alignItems: 'center', justifyContent: 'center' }}><PrizeArt prize={tile} size={artSize} /></View>;
          })}
        </Animated.View>
      )}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: look.color, opacity: shine.interpolate(FLASH) }} />
    </Animated.View>
  );
}

// Ten windows spin together and stop one after another. `settled` is how many
// have stopped; the next one trembles when it hides a rare prize.
export function SlotGrid({ prizes, width, settled, still, open = false }) {
  const slotWidth = Math.floor((width - SLOT_GAP * 6) / 5);
  return (
    <View style={{ minHeight: SLOT_GRID_HEIGHT, padding: SLOT_GAP, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', gap: SLOT_GAP }}>
      {prizes.map((prize, index) => (
        <Slot key={index} order={index} prize={prize} width={slotWidth} stopped={index < settled} tense={index === settled && isHighlight(prize)} still={still} open={open} />
      ))}
    </View>
  );
}

// ---- reveal ---------------------------------------------------------------

function Rays({ color, still }) {
  const turn = useLoop(16000, { still });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 2, height: 2, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
      {Array.from({ length: 12 }, (_, index) => (
        <View key={index} style={{ position: 'absolute', borderLeftWidth: 20, borderRightWidth: 20, borderTopWidth: 250, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color, opacity: index % 2 ? 0.1 : 0.22, transform: [{ rotate: `${index * 30}deg` }, { translateY: -125 }] }} />
      ))}
    </Animated.View>
  );
}

function Confetti({ color, count, burst }) {
  const bits = useMemo(() => {
    const random = seeded(count * 31 + 5);
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + random() * 0.5;
      const reach = 90 + random() * 120;
      return {
        x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, size: 6 + random() * 8, turn: `${Math.round(random() * 900 - 450)}deg`,
        color: [color, NIGHT.gold, '#FFFFFF', '#FF8FC7', '#B79CFF'][index % 5], note: index % 4 === 0 ? ['fx_note', 'fx_notes', 'fx_star'][index % 3] : null,
      };
    });
  }, [color, count]);
  return bits.map((bit, index) => {
    const style = {
      position: 'absolute',
      opacity: burst.interpolate({ inputRange: [0, 0.05, 0.7, 1], outputRange: [0, 1, 1, 0] }),
      transform: [
        { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, bit.x] }) },
        { translateY: burst.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, bit.y - 24, bit.y + 70] }) },
        { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', bit.turn] }) },
      ],
    };
    return bit.note
      ? <Animated.Image key={index} source={ICONS[bit.note]} fadeDuration={0} style={[style, { width: bit.size + 12, height: bit.size + 12, tintColor: bit.color }]} />
      : <Animated.View key={index} style={[style, { width: bit.size, height: bit.size * 0.6, backgroundColor: bit.color }]} />;
  });
}

// A light strip running across a won background.
function Shimmer({ still }) {
  const slide = useLoop(2300, { still });
  if (still) return null;
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -40, bottom: -40, width: 46, backgroundColor: '#FFFFFF', opacity: 0.28, transform: [{ translateX: slide.interpolate({ inputRange: [0, 0.6, 1], outputRange: [-120, 360, 360] }) }, { rotate: '18deg' }] }} />;
}

// The prize bursts out of the light. Mount it with a new key for every prize.
export function PrizeReveal({ prize, width, still }) {
  const look = PRIZE_KINDS[prize.kind];
  const nothing = prize.kind === 'none';
  const enter = useRef(new Animated.Value(still ? 1 : 0)).current;
  const burst = useRef(new Animated.Value(still ? 1 : 0)).current;
  const float = useLoop(1500, { still: still || nothing, alternate: true, rest: 0.5 });

  useEffect(() => {
    if (still) return undefined;
    const show = Animated.parallel([
      Animated.spring(enter, { toValue: 1, speed: 7, bounciness: nothing ? 4 : 14, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 1, duration: 1700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    show.start();
    return () => show.stop();
  }, [enter, burst, still, nothing]);

  const artWidth = Math.min(width - 24, 300);
  return (
    <View testID="prize-reveal" style={{ width: '100%', alignItems: 'center' }}>
      <View style={{ width: '100%', height: 262, alignItems: 'center', justifyContent: 'center' }}>
        {nothing ? null : <Rays color={look.color} still={still} />}
        {nothing || still ? null : [0, 0.14].map((delay) => (
          <Animated.View key={delay} pointerEvents="none" style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 5, borderColor: look.color, opacity: burst.interpolate({ inputRange: [0, delay + 0.01, delay + 0.6, 1], outputRange: [0, 0.9, 0, 0] }), transform: [{ scale: burst.interpolate({ inputRange: [0, delay + 0.001, 1], outputRange: [0.2, 0.2, 2.6] }) }] }} />
        ))}
        <Animated.View
          style={{
            alignItems: 'center', justifyContent: 'center',
            transform: [
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) },
              { rotate: enter.interpolate({ inputRange: [0, 1], outputRange: [nothing ? '0deg' : '-28deg', '0deg'] }) },
              { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [5, -5] }) },
            ],
          }}
        >
          {prize.kind === 'background' ? (
            <View style={{ width: artWidth, height: artWidth * 0.625, borderRadius: 10, borderWidth: 5, borderColor: look.color, overflow: 'hidden', backgroundColor: look.tile }}>
              <Image source={getItemImage(prize.assetKey)} style={{ width: '100%', height: '100%' }} resizeMode="cover" fadeDuration={0} />
              <Shimmer still={still} />
            </View>
          ) : (
            <View style={{ width: 176, height: 176, borderRadius: 88, borderWidth: 5, borderColor: look.color, backgroundColor: look.tile, alignItems: 'center', justifyContent: 'center' }}>
              {prize.memberId ? <PixelCharacter memberId={prize.memberId} size={158} state="happy" reduceMotion={still} /> : <PrizeArt prize={prize} size={112} />}
            </View>
          )}
        </Animated.View>
        {nothing || still ? null : <Confetti color={look.color} count={isHighlight(prize) ? 34 : 18} burst={burst} />}
      </View>
      <View style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, backgroundColor: look.color }}>
        <Text style={{ color: '#22152C', fontSize: 11, fontWeight: '900', letterSpacing: 1.2 }}>{prize.guaranteed ? `${look.label} · ГАРАНТИЯ` : look.label}</Text>
      </View>
      <Text style={{ color: NIGHT.cream, fontSize: 24, fontWeight: '900', textAlign: 'center', marginTop: 8 }}>{prize.name}</Text>
      {prize.note ? <Text style={{ color: NIGHT.soft, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 4, maxWidth: 300 }}>{prize.note}</Text> : null}
    </View>
  );
}
