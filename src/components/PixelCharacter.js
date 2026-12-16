import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Burst from './Burst';
import { motionOf, reactionFor } from '../utils/characters';
import { isMemberCompatibleWithItem } from '../utils/equipment';
import { wearableStyle } from '../utils/placements';

const SPRITES = {
  yui: {
    idle: require('../../assets/characters/yui/yui_idle.png'),
    happy: require('../../assets/characters/yui/yui_happy.png'),
    practice: require('../../assets/characters/yui/yui_practice.png'),
    blink: require('../../assets/characters/yui/yui_blink.png'), // closed eyes drawn over idle
  },
  mio: {
    idle: require('../../assets/characters/mio/mio_idle.png'),
    happy: require('../../assets/characters/mio/mio_happy.png'),
    practice: require('../../assets/characters/mio/mio_practice.png'),
    blink: require('../../assets/characters/mio/mio_blink.png'), // closed eyes drawn over idle
  },
  ritsu: {
    idle: require('../../assets/characters/ritsu/ritsu_idle.png'),
    happy: require('../../assets/characters/ritsu/ritsu_happy.png'),
    practice: require('../../assets/characters/ritsu/ritsu_practice.png'),
    blink: require('../../assets/characters/ritsu/ritsu_blink.png'), // closed eyes drawn over idle
  },
  tsumugi: {
    idle: require('../../assets/characters/tsumugi/tsumugi_idle.png'),
    happy: require('../../assets/characters/tsumugi/tsumugi_happy.png'),
    practice: require('../../assets/characters/tsumugi/tsumugi_practice.png'),
    blink: require('../../assets/characters/tsumugi/tsumugi_blink.png'), // closed eyes drawn over idle
  },
  azusa: {
    idle: require('../../assets/characters/azusa/azusa_idle.png'),
    happy: require('../../assets/characters/azusa/azusa_happy.png'),
    practice: require('../../assets/characters/azusa/azusa_practice.png'),
    blink: require('../../assets/characters/azusa/azusa_blink.png'), // closed eyes drawn over idle
  },
};
const PLACEHOLDER = require('../../assets/characters/placeholder.png');
const WEARABLES = {
  pastel_ribbon: require('../../assets/items/wearables/ribbon.png'),
  star_hairpin: require('../../assets/items/wearables/star_hairpin.png'),
  music_badge: require('../../assets/items/wearables/music_badge.png'),
  pick_charm: require('../../assets/items/wearables/pick_charm.png'),
};

const FILL = { width: '100%', height: '100%' };
const REACTION_MS = 1150;
const wave = Easing.inOut(Easing.sin);
const to = (value, duration, easing = wave) => withTiming(value, { duration, easing });
const up = (value, duration) => to(value, duration, Easing.out(Easing.quad));
const down = (duration) => to(0, duration, Easing.in(Easing.quad));

// One-off moves. `lift` is in pixels, `tilt` in degrees, `squash` 1 = crouching,
// -1 = stretched, `turn` 1 = a full paper-doll turn.
function playMove(move, { lift, tilt, squash, turn, shift }, size) {
  const jump = (height) => {
    squash.value = withSequence(to(0.9, 90), to(-0.8, 150), to(0, 190), to(0.8, 80), to(-0.2, 110), to(0, 120));
    lift.value = withSequence(withDelay(90, up(-size * height, 210)), down(190), up(-size * height * 0.25, 110), down(110));
  };
  if (move === 'jump') jump(0.2);
  else if (move === 'hop') jump(0.09);
  else if (move === 'spin') {
    jump(0.13);
    turn.value = 0;
    turn.value = withDelay(80, withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) }, (finished) => { 'worklet'; if (finished) turn.value = 0; }));
  } else if (move === 'wiggle') {
    tilt.value = withSequence(to(9, 80), to(-9, 120), to(7, 110), to(-6, 110), to(3, 90), to(0, 90));
    squash.value = withSequence(to(0.4, 80), to(-0.3, 200), to(0, 220));
  } else if (move === 'drum') {
    lift.value = withSequence(...[0.1, 0.07, 0.1, 0.07].flatMap((height) => [up(-size * height, 90), down(90)]));
    tilt.value = withSequence(to(7, 90), to(-7, 180), to(7, 180), to(-5, 180), to(0, 120));
  } else if (move === 'shy') {
    squash.value = withSequence(to(0.9, 130), withDelay(330, to(-0.2, 170)), to(0, 160));
    tilt.value = withSequence(to(-6, 150), withDelay(300, to(3, 190)), to(0, 170));
  } else if (move === 'sway') {
    tilt.value = withSequence(to(8, 240), to(-8, 380), to(0, 260));
    lift.value = withSequence(up(-size * 0.05, 240), down(190), up(-size * 0.05, 190), down(240));
  } else if (move === 'nod') {
    squash.value = withSequence(to(0.7, 120), to(-0.3, 120), to(0.7, 120), to(0, 180));
  } else if (move === 'shake') {
    shift.value = withSequence(to(-size * 0.05, 50), to(size * 0.05, 80), to(-size * 0.04, 80), to(size * 0.03, 70), to(0, 60));
  }
}

// `state` is the lasting pose. A tap (onPress) or a changed `reactionKey` plays
// a short reaction over it. `lively` also lets her play a few notes by herself,
// `silhouette` hides a member who has not joined yet.
export default function PixelCharacter({
  memberId, state = 'idle', size = 112, reduceMotion = false, style, onPress, accessories = [],
  reactionKey = 0, lively = false, shadow = false, silhouette = false, accessibilityLabel, testID,
}) {
  const motion = motionOf(memberId);
  const breath = useSharedValue(0);
  const rock = useSharedValue(0);
  const lift = useSharedValue(0);
  const tilt = useSharedValue(0);
  const squash = useSharedValue(0);
  const turn = useSharedValue(0);
  const shift = useSharedValue(0);
  const values = useRef({ lift, tilt, squash, turn, shift }).current;
  const [taps, setTaps] = useState(0);
  const [pose, setPose] = useState(null); // short pose shown over `state`
  const [blink, setBlink] = useState(false);
  const [burst, setBurst] = useState(0);
  const poseTimer = useRef(null);
  const busy = useRef(false);
  const still = reduceMotion || silhouette;
  const shown = pose || state;
  const playing = shown === 'practice';

  const showPose = useCallback((name, ms) => {
    clearTimeout(poseTimer.current);
    busy.current = true;
    setPose(name);
    poseTimer.current = setTimeout(() => { busy.current = false; setPose(null); }, ms);
  }, []);
  useEffect(() => () => clearTimeout(poseTimer.current), []);

  // Breathing, or bouncing to the beat while playing.
  useEffect(() => {
    if (still) { breath.value = 0; rock.value = 0; return undefined; }
    const beat = playing ? 230 : motion.tempo;
    // Starts from wherever she is now, so changing the pose never jerks.
    breath.value = withSequence(to(0, beat), withRepeat(to(1, beat), -1, true));
    rock.value = withSequence(to(-1, beat), withRepeat(to(1, beat * 2), -1, true));
    return () => { cancelAnimation(breath); cancelAnimation(rock); };
  }, [still, playing, motion, breath, rock]);

  useEffect(() => {
    if (!still && state === 'happy') playMove('hop', values, size);
  }, [still, state, size, values]);
  useEffect(() => () => Object.values(values).forEach(cancelAnimation), [values]);

  // Reactions.
  const reaction = reactionKey + taps;
  const lastReaction = useRef(reaction);
  useEffect(() => {
    if (reaction === lastReaction.current) return;
    lastReaction.current = reaction;
    if (silhouette) {
      if (!reduceMotion) playMove('shake', values, size);
      return;
    }
    showPose('happy', REACTION_MS);
    if (reduceMotion) return;
    playMove(reactionFor(memberId, reaction - 1), values, size);
    setBurst((value) => value + 1);
  }, [reaction, silhouette, reduceMotion, memberId, size, values, showPose]);
  useEffect(() => {
    if (!burst) return undefined;
    const timer = setTimeout(() => setBurst(0), 1100);
    return () => clearTimeout(timer);
  }, [burst]);

  // Blinking.
  const canBlink = !still && shown === 'idle';
  useEffect(() => {
    if (!canBlink) { setBlink(false); return undefined; }
    let timer;
    const wait = () => {
      timer = setTimeout(() => {
        setBlink(true);
        timer = setTimeout(() => { setBlink(false); wait(); }, 130);
      }, 1800 + Math.random() * 3200);
    };
    wait();
    return () => clearTimeout(timer);
  }, [canBlink]);

  // Now and then she plays a few notes on her own.
  useEffect(() => {
    if (!lively || still || state !== 'idle') return undefined;
    let timer;
    const wait = () => {
      timer = setTimeout(() => {
        if (!busy.current) showPose('practice', 2000);
        wait();
      }, 7000 + Math.random() * 9000);
    };
    wait();
    return () => clearTimeout(timer);
  }, [lively, still, state, showPose]);

  const bodyStyle = useAnimatedStyle(() => {
    const facing = Math.cos(turn.value * Math.PI * 2);
    const width = Math.abs(facing) < 0.06 ? 0.06 : facing; // never a zero-width layer
    const bounce = playing ? -size * 0.035 * breath.value : 0;
    return {
      transform: [
        { translateX: shift.value },
        { translateY: lift.value + bounce },
        { rotate: `${tilt.value + rock.value * (playing ? 2.6 : motion.sway)}deg` },
        { scaleX: width * (1 + 0.1 * squash.value - 0.012 * breath.value) },
        { scaleY: 1 - 0.13 * squash.value + 0.026 * breath.value },
      ],
    };
  });
  const shadowStyle = useAnimatedStyle(() => {
    const height = Math.min(1, Math.abs(lift.value) / (size * 0.25));
    return { opacity: 0.26 - 0.14 * height, transform: [{ scale: 1 - 0.35 * height }] };
  });

  const sprites = SPRITES[memberId];
  const sprite = sprites?.[shown] || PLACEHOLDER;
  const content = (
    <View testID={onPress ? undefined : testID} style={[{ width: size, height: size }, style]}>
      {shadow ? <Animated.View style={[{ position: 'absolute', left: size * 0.22, bottom: size * 0.005, width: size * 0.56, height: size * 0.08, borderRadius: size, backgroundColor: '#2A1A33' }, shadowStyle]} /> : null}
      <Animated.View style={[{ width: size, height: size, transformOrigin: '50% 95%' }, bodyStyle]}>
        <Image source={sprite} style={silhouette ? { ...FILL, tintColor: '#3F3148' } : FILL} resizeMode="contain" fadeDuration={0} />
        {sprites && !silhouette ? <Image source={sprites.blink} style={{ ...FILL, position: 'absolute', opacity: blink && shown === 'idle' ? 1 : 0 }} resizeMode="contain" fadeDuration={0} /> : null}
        {accessories.map((item) => {
          const assetKey = item.asset_key || item.assetKey;
          // The points are known for every pose, so clothes follow the head and the body.
          const place = wearableStyle(assetKey, memberId, shown);
          if (!WEARABLES[assetKey] || !place || !isMemberCompatibleWithItem(item, memberId)) return null;
          return <Image key={item.item_id || item.id || assetKey} source={WEARABLES[assetKey]} pointerEvents="none" style={place} resizeMode="contain" fadeDuration={0} />;
        })}
      </Animated.View>
      {burst ? <Burst key={burst} size={size} glyphs={motion.glyphs} colors={motion.colors} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={() => { setTaps((value) => value + 1); onPress(); }}>
      {content}
    </Pressable>
  );
}
