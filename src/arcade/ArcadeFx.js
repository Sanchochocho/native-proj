// Animated building blocks for the arcade (React Native Animated only).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Icon from '../components/Icon';
import { ICONS } from '../utils/icons';
import { PADS } from './engine';

export const STAGE = {
  bg: '#2F2339',
  panel: '#3B2D47',
  line: '#6E5A7A',
  gold: '#F2CF7E',
  goldDeep: '#B8873F',
  cream: '#FFF6E8',
  soft: '#D9CBE0',
  good: '#8FD3A4',
  bad: '#F08A97',
  perfect: '#FFE08A',
};

const FEEDBACK_COLORS = {
  perfect: STAGE.perfect,
  good: STAGE.good,
  correct: STAGE.good,
  levelup: STAGE.perfect,
  early: '#F6B67A',
  late: '#F6B67A',
  miss: STAGE.bad,
  wrong: STAGE.bad,
  fail: STAGE.bad,
};

// ---- instrument pad -------------------------------------------------------

export function PadButton({ pad, onPress, disabled, lit = false, mark = null, markId = 0, selected = false, reduceMotion = false, height = 112 }) {
  const info = PADS[pad];
  const press = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(lit ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(glow, { toValue: lit ? 1 : 0, duration: lit ? 90 : 220, useNativeDriver: true }).start();
  }, [lit, glow]);

  useEffect(() => {
    if (!markId || reduceMotion) return;
    if (mark === 'wrong') {
      shake.setValue(0);
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 45, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 70, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 1, duration: 70, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 45, useNativeDriver: true }),
      ]).start();
    } else if (mark === 'correct') {
      pop.setValue(1.12);
      Animated.spring(pop, { toValue: 1, speed: 18, bounciness: 12, useNativeDriver: true }).start();
    }
  }, [markId, mark, reduceMotion, shake, pop]);

  const pressIn = () => Animated.timing(press, { toValue: 1, duration: 60, useNativeDriver: true }).start();
  const pressOut = () => Animated.spring(press, { toValue: 0, speed: 30, bounciness: 9, useNativeDriver: true }).start();

  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, 5] });
  const scale = Animated.multiply(pop, glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] }));
  const translateX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-7, 7] });
  const ring = mark === 'wrong' ? STAGE.bad : mark === 'correct' || selected ? STAGE.good : null;

  return (
    <Pressable
      testID={`pad-${pad}`}
      accessibilityRole="button"
      accessibilityLabel={info.name}
      disabled={disabled}
      onPressIn={pressIn}
      onPressOut={pressOut}
      onPress={() => onPress?.(pad)}
      style={{ width: '48.5%', height }}
    >
      <Animated.View style={{ flex: 1, transform: [{ translateX }, { scale }] }}>
        {/* 3D base */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, backgroundColor: info.deep, borderRadius: 14 }} />
        <Animated.View style={{
          flex: 1, marginBottom: 6, borderRadius: 14, backgroundColor: info.color, borderWidth: 3,
          borderColor: ring || '#2A2032', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
          transform: [{ translateY }], opacity: disabled && !lit ? 0.72 : 1,
        }}>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFFFFF', opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.75] }) }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 8, right: 8, top: 6, height: 10, borderRadius: 6, backgroundColor: '#FFFFFF', opacity: 0.35 }} />
          <Icon name={selected ? 'check' : info.symbol} size={height > 100 ? 48 : 38} />
          <Text style={{ color: '#3A2C42', fontSize: 11, fontWeight: '900', marginTop: 6, letterSpacing: 1 }}>{info.name}</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export function PadGrid({ onPress, disabled, litPad = null, litPads = [], flash = null, selection = [], reduceMotion, height }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
      {PADS.map((pad) => (
        <PadButton
          key={pad.id}
          pad={pad.id}
          onPress={onPress}
          disabled={disabled}
          lit={litPad === pad.id || litPads.includes(pad.id)}
          mark={flash?.pad === pad.id ? flash.kind : null}
          markId={flash?.pad === pad.id ? flash.id : 0}
          selected={selection.includes(pad.id)}
          reduceMotion={reduceMotion}
          height={height}
        />
      ))}
    </View>
  );
}

// ---- background notes -----------------------------------------------------

const NOTE_GLYPHS = ['fx_note', 'fx_notes', 'fx_notes', 'fx_note', 'fx_note', 'fx_notes'];

export function FloatingNotes({ reduceMotion = false, count = 6 }) {
  const values = useMemo(() => Array.from({ length: count }, () => new Animated.Value(0)), [count]);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const loops = values.map((value, index) => Animated.loop(Animated.sequence([
      Animated.delay(index * 650),
      Animated.timing(value, { toValue: 1, duration: 5200 + index * 400, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])));
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [values, reduceMotion]);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      {values.map((value, index) => (
        <Animated.Image
          key={index}
          source={ICONS[NOTE_GLYPHS[index % NOTE_GLYPHS.length]]}
          fadeDuration={0}
          style={{
            position: 'absolute', left: `${8 + index * 15}%`, bottom: -20, width: 18 + (index % 3) * 5, height: 18 + (index % 3) * 5, tintColor: index % 2 ? STAGE.gold : '#E7A5C0',
            opacity: value.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 0.32, 0.22, 0] }),
            transform: [
              { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -260] }) },
              { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '14deg'] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

// ---- 3-2-1 countdown ------------------------------------------------------

export function Countdown({ onDone, sound, reduceMotion = false }) {
  const [label, setLabel] = useState('3');
  const scale = useRef(new Animated.Value(0.4)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => {
    const steps = ['3', '2', '1', 'GO!'];
    const timers = [];
    steps.forEach((step, index) => {
      timers.push(setTimeout(() => {
        setLabel(step);
        soundRef.current?.(step === 'GO!' ? 'go' : 'tick');
        scale.setValue(reduceMotion ? 1 : 0.4);
        if (!reduceMotion) Animated.spring(scale, { toValue: 1, speed: 16, bounciness: 14, useNativeDriver: true }).start();
      }, index * 560));
    });
    timers.push(setTimeout(() => doneRef.current?.(), steps.length * 560 + 120));
    return () => timers.forEach(clearTimeout);
  }, [scale, reduceMotion]);

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 150 }}>
      <Text style={{ color: STAGE.soft, fontSize: 10, fontWeight: '900', letterSpacing: 2 }}>ПРИГОТОВЬСЯ</Text>
      <Animated.Text testID="countdown" style={{ color: label === 'GO!' ? STAGE.good : STAGE.gold, fontSize: 64, fontWeight: '900', transform: [{ scale }], textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 3 } }}>
        {label}
      </Animated.Text>
    </View>
  );
}

// ---- judgement popup ------------------------------------------------------

export function JudgementPopup({ feedback, feedbackId, reduceMotion = false }) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!feedbackId) return;
    value.setValue(0);
    Animated.timing(value, { toValue: 1, duration: reduceMotion ? 10 : 820, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [feedbackId, value, reduceMotion]);
  if (!feedback) return null;
  const color = FEEDBACK_COLORS[feedback.kind] || STAGE.cream;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', alignSelf: 'center', top: 6, alignItems: 'center',
        opacity: value.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [8, -22] }) },
          { scale: value.interpolate({ inputRange: [0, 0.18, 0.3, 1], outputRange: [0.5, 1.25, 1, 1] }) },
        ],
      }}
    >
      <Text testID="judgement" style={{ color, fontSize: 24, fontWeight: '900', letterSpacing: 1, textShadowColor: '#1B1220', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } }}>{feedback.text}</Text>
      {feedback.points > 0 ? <Text style={{ color, fontSize: 13, fontWeight: '900' }}>+{feedback.points}</Text> : null}
    </Animated.View>
  );
}

// ---- HUD bits -------------------------------------------------------------

export function ComboBadge({ combo, reduceMotion = false }) {
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (combo < 2 || reduceMotion) return;
    pop.setValue(1.35);
    Animated.spring(pop, { toValue: 1, speed: 20, bounciness: 14, useNativeDriver: true }).start();
  }, [combo, pop, reduceMotion]);
  if (combo < 2) return <View style={{ minWidth: 70 }} />;
  return (
    <Animated.View style={{ minWidth: 70, alignItems: 'center', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: combo >= 6 ? '#7A3F5E' : '#5B4468', borderWidth: 1, borderColor: STAGE.gold, transform: [{ scale: pop }] }}>
      <Text style={{ color: STAGE.gold, fontSize: 12, fontWeight: '900' }}>×{combo} КОМБО</Text>
    </Animated.View>
  );
}

export function Lives({ max, used }) {
  if (!max) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={`Жизни: ${max - used} из ${max}`}>
      {Array.from({ length: max }, (_, index) => (
        <Icon key={index} name={index < max - used ? 'heart' : 'heart_empty'} size={18} style={{ opacity: index < max - used ? 1 : 0.4 }} />
      ))}
    </View>
  );
}

export function RoundDots({ total, current, done = false }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: total > 8 ? 4 : 6 }}>
      {Array.from({ length: total }, (_, index) => {
        const passed = done || index < current;
        const active = !done && index === current;
        return <View key={index} style={{ width: active ? 18 : 8, height: 8, borderRadius: 4, backgroundColor: passed ? STAGE.gold : active ? STAGE.cream : '#5E4B69' }} />;
      })}
    </View>
  );
}

export function AnimatedProgress({ value, color = STAGE.gold, height = 8 }) {
  const width = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    Animated.timing(width, { toValue: value, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [value, width]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: '#55445F', overflow: 'hidden' }}>
      <Animated.View style={{ height: '100%', borderRadius: height / 2, backgroundColor: color, width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' }) }} />
    </View>
  );
}

// ---- rhythm lane ----------------------------------------------------------

export function BeatTrack({ beatKey, running, durationMs, targetMs, perfectMs, goodMs, pad }) {
  const [width, setWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!running) { progress.stopAnimation(); return undefined; }
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: durationMs, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [beatKey, running, durationMs, progress]);

  const pct = (ms) => `${Math.max(0, Math.min(100, (ms / durationMs) * 100))}%`;
  const puck = 44;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: 64, justifyContent: 'center' }}>
      <View style={{ height: 30, borderRadius: 15, backgroundColor: '#251B2D', borderWidth: 2, borderColor: STAGE.line, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: pct(targetMs - goodMs), width: pct(goodMs * 2), backgroundColor: '#4E6B57' }} />
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: pct(targetMs - perfectMs), width: pct(perfectMs * 2), backgroundColor: '#8C7A3C' }} />
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: pct(targetMs), width: 3, marginLeft: -1, backgroundColor: STAGE.gold }} />
      </View>
      <View style={{ position: 'absolute', left: pct(targetMs), top: 4, width: puck + 12, height: puck + 12, marginLeft: -(puck + 12) / 2, borderRadius: (puck + 12) / 2, borderWidth: 3, borderColor: STAGE.gold, opacity: 0.85 }} />
      {width > 0 && pad != null ? (
        <Animated.View style={{
          position: 'absolute', left: -puck / 2, top: 10, width: puck, height: puck, borderRadius: puck / 2,
          backgroundColor: PADS[pad]?.color || STAGE.cream, borderWidth: 3, borderColor: '#2A2032', alignItems: 'center', justifyContent: 'center',
          transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, width] }) }],
        }}>
          <Icon name={PADS[pad]?.symbol} size={26} />
        </Animated.View>
      ) : null}
    </View>
  );
}

// ---- moving fader (mix engineer) ------------------------------------------

export function faderLevelAt(elapsedMs, periodMs) {
  const phase = ((Math.max(0, elapsedMs) % periodMs) + periodMs) % periodMs / periodMs;
  return phase < 0.5 ? phase * 2 : 2 - phase * 2;
}

export function FaderSweep({ sweepKey, running, periodMs, target, perfect, good, lastMix, onStop, disabled }) {
  const level = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState(0);
  const stoppedRef = useRef(false);
  const startedAtRef = useRef(0);

  useEffect(() => {
    stoppedRef.current = false;
    if (!running) return undefined;
    level.setValue(0);
    startedAtRef.current = Date.now();
    const half = periodMs / 2;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(level, { toValue: 1, duration: half, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(level, { toValue: 0, duration: half, easing: Easing.linear, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [sweepKey, running, periodMs, level]);

  const stop = () => {
    if (stoppedRef.current || !running) return;
    stoppedRef.current = true;
    // The level is a triangle wave over time; the native driver can report the
    // exact on-screen value, but its callback is async and not guaranteed, so
    // fall back to the time-based value if it does not arrive quickly.
    const fallback = faderLevelAt(Date.now() - startedAtRef.current, periodMs);
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      onStop?.(Number.isFinite(value) ? value : fallback);
    };
    level.stopAnimation(settle);
    setTimeout(() => settle(fallback), 120);
  };

  const knob = 34;
  const travel = Math.max(0, height - knob);
  const shownLevel = lastMix ? lastMix.value : null;
  // Bands are drawn where the knob's centre sits for that level.
  const bandStyle = (half, color) => {
    const low = Math.max(0, target - half);
    const high = Math.min(1, target + half);
    return {
      position: 'absolute', left: 0, right: 0, backgroundColor: color,
      bottom: low * travel + knob / 2, height: Math.max(2, (high - low) * travel),
    };
  };

  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'stretch' }}>
      <View style={{ width: 96, height: 236, borderRadius: 14, backgroundColor: '#251B2D', borderWidth: 2, borderColor: STAGE.line, padding: 8 }}>
        <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)} style={{ flex: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: '#3A2C45' }}>
          {/* LED ladder */}
          {Array.from({ length: 12 }, (_, index) => (
            <View key={index} style={{ position: 'absolute', left: 6, right: 6, height: 5, borderRadius: 2, bottom: `${(index / 12) * 100 + 3}%`, backgroundColor: index > 9 ? '#9A4B57' : index > 6 ? '#9C8445' : '#4F7A5D', opacity: 0.6 }} />
          ))}
          {target != null && height > 0 ? <View style={bandStyle(good, 'rgba(143, 211, 164, 0.35)')} /> : null}
          {target != null && height > 0 ? <View style={bandStyle(perfect, 'rgba(255, 224, 138, 0.75)')} /> : null}
          {height > 0 ? (
            <Animated.View style={{
              position: 'absolute', left: 4, right: 4, height: knob, bottom: 0, borderRadius: 7,
              backgroundColor: lastMix ? (lastMix.kind === 'perfect' ? STAGE.perfect : lastMix.kind === 'good' ? STAGE.good : STAGE.bad) : '#EDE3F0',
              borderWidth: 3, borderColor: '#2A2032', alignItems: 'center', justifyContent: 'center',
              transform: [{ translateY: shownLevel != null ? -shownLevel * travel : level.interpolate({ inputRange: [0, 1], outputRange: [0, -travel] }) }],
            }}>
              <View style={{ width: '70%', height: 3, backgroundColor: '#2A2032' }} />
            </Animated.View>
          ) : null}
        </View>
      </View>
      <View style={{ flex: 1, justifyContent: 'space-between', gap: 10 }}>
        <View style={{ padding: 11, borderRadius: 12, backgroundColor: '#251B2D', borderWidth: 1, borderColor: STAGE.line }}>
          <Text style={{ color: STAGE.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>ЗОЛОТАЯ ЗОНА</Text>
          <Text testID="mixer-target" style={{ color: STAGE.cream, fontSize: 24, fontWeight: '900', marginTop: 2 }}>{target != null ? `${Math.round(target * 100)}%` : '—'}</Text>
          <Text style={{ color: STAGE.soft, fontSize: 10, marginTop: 3 }}>Останови фейдер, когда он проходит золотую полосу.</Text>
          {lastMix ? <Text style={{ color: STAGE.cream, fontSize: 11, fontWeight: '900', marginTop: 6 }}>Твой уровень: {Math.round(lastMix.value * 100)}%</Text> : null}
        </View>
        <Pressable
          testID="mixer-stop"
          accessibilityRole="button"
          disabled={disabled || !running}
          onPress={stop}
          style={({ pressed }) => ({
            minHeight: 86, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
            backgroundColor: disabled || !running ? '#6C5B74' : pressed ? '#D9A94F' : STAGE.gold,
            borderWidth: 3, borderColor: '#2A2032', borderBottomWidth: 7, transform: [{ translateY: pressed ? 3 : 0 }],
          })}
        >
          <Icon name="faders" size={32} style={{ marginBottom: 3 }} />
          <Text style={{ color: '#3A2C42', fontSize: 15, fontWeight: '900', letterSpacing: 1 }}>СТОП!</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---- listening equalizer --------------------------------------------------

export function ListeningWave({ active, reduceMotion = false }) {
  const bars = useMemo(() => Array.from({ length: 9 }, () => new Animated.Value(0.3)), []);
  useEffect(() => {
    if (!active || reduceMotion) { bars.forEach((bar) => bar.setValue(0.3)); return undefined; }
    const loops = bars.map((bar, index) => Animated.loop(Animated.sequence([
      Animated.timing(bar, { toValue: 1, duration: 180 + (index % 4) * 70, useNativeDriver: true }),
      Animated.timing(bar, { toValue: 0.25, duration: 200 + (index % 3) * 60, useNativeDriver: true }),
    ])));
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [active, reduceMotion, bars]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 70 }}>
      {bars.map((bar, index) => (
        <Animated.View key={index} style={{ width: 9, height: 64, borderRadius: 5, backgroundColor: index % 2 ? STAGE.gold : '#E7A5C0', transform: [{ scaleY: bar }] }} />
      ))}
    </View>
  );
}

// ---- result stars ---------------------------------------------------------

export function StarRow({ stars, sound, reduceMotion = false }) {
  const values = useMemo(() => [0, 1, 2].map(() => new Animated.Value(reduceMotion ? 1 : 0)), [reduceMotion]);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    if (reduceMotion) return undefined;
    const timers = values.map((value, index) => setTimeout(() => {
      if (index < stars) soundRef.current?.('star');
      Animated.spring(value, { toValue: 1, speed: 12, bounciness: 15, useNativeDriver: true }).start();
    }, 280 + index * 260));
    return () => timers.forEach(clearTimeout);
  }, [values, stars, reduceMotion]);
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }} accessibilityLabel={`Звёзд: ${stars} из 3`}>
      {values.map((value, index) => (
        <Animated.Image
          key={index}
          source={ICONS[index < stars ? 'star' : 'star_empty']}
          fadeDuration={0}
          style={{
            width: index === 1 ? 58 : 46, height: index === 1 ? 58 : 46, opacity: index < stars ? 1 : 0.35, marginBottom: index === 1 ? 8 : 0,
            transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }, { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '0deg'] }) }],
          }}
        />
      ))}
    </View>
  );
}

export function CountUp({ value, duration = 900, style, testID }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const steps = 18;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      setShown(Math.round((value * step) / steps));
      if (step >= steps) clearInterval(timer);
    }, duration / steps);
    return () => clearInterval(timer);
  }, [value, duration]);
  return <Text testID={testID} style={style}>{shown}</Text>;
}

export function EntranceView({ index = 0, reduceMotion = false, children, style }) {
  const value = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(value, { toValue: 1, duration: 420, delay: index * 70, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [value, index, reduceMotion]);
  return (
    <Animated.View style={[style, { opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}
