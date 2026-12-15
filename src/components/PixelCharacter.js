import React, { useEffect } from 'react';
import { Image, Pressable } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

const SPRITES = {
  yui: {
    idle: require('../../assets/characters/yui/yui_idle.png'),
    happy: require('../../assets/characters/yui/yui_happy.png'),
    practice: require('../../assets/characters/yui/yui_practice.png'),
  },
  mio: {
    idle: require('../../assets/characters/mio/mio_idle.png'),
    happy: require('../../assets/characters/mio/mio_happy.png'),
    practice: require('../../assets/characters/mio/mio_practice.png'),
  },
  ritsu: {
    idle: require('../../assets/characters/ritsu/ritsu_idle.png'),
    happy: require('../../assets/characters/ritsu/ritsu_happy.png'),
    practice: require('../../assets/characters/ritsu/ritsu_practice.png'),
  },
  tsumugi: {
    idle: require('../../assets/characters/tsumugi/tsumugi_idle.png'),
    happy: require('../../assets/characters/tsumugi/tsumugi_happy.png'),
    practice: require('../../assets/characters/tsumugi/tsumugi_practice.png'),
  },
  azusa: {
    idle: require('../../assets/characters/azusa/azusa_idle.png'),
    happy: require('../../assets/characters/azusa/azusa_happy.png'),
    practice: require('../../assets/characters/azusa/azusa_practice.png'),
  },
};
const PLACEHOLDER = require('../../assets/characters/placeholder.png');
const WEARABLES = {
  pastel_ribbon: { source: require('../../assets/items/wearables/ribbon.png'), style: { left: '49%', top: '7%', width: '24%', height: '19%' } },
  star_hairpin: { source: require('../../assets/items/wearables/star_hairpin.png'), style: { left: '27%', top: '12%', width: '25%', height: '18%' } },
  music_badge: { source: require('../../assets/items/wearables/music_badge.png'), style: { left: '58%', top: '53%', width: '12%', height: '12%' } },
  pick_charm: { source: require('../../assets/items/wearables/pick_charm.png'), style: { left: '43%', top: '47%', width: '14%', height: '21%' } },
};

export default function PixelCharacter({ memberId, state = 'idle', size = 112, reduceMotion = false, style, onPress, accessories = [] }) {
  const lift = useSharedValue(0);
  const tilt = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(lift);
    cancelAnimation(tilt);
    cancelAnimation(scale);
    if (reduceMotion) {
      lift.value = 0;
      tilt.value = 0;
      scale.value = 1;
      return;
    }
    if (state === 'happy') {
      lift.value = withSequence(
        withTiming(-9, { duration: 150 }),
        withTiming(0, { duration: 170 }),
        withTiming(-5, { duration: 130 }),
        withTiming(0, { duration: 160 })
      );
      scale.value = withSequence(withTiming(1.07, { duration: 150 }), withTiming(1, { duration: 220 }));
    } else if (state === 'practice') {
      lift.value = withRepeat(withSequence(withTiming(-3, { duration: 280 }), withTiming(2, { duration: 280 })), -1, true);
      tilt.value = withRepeat(withSequence(withTiming(-2, { duration: 250 }), withTiming(2, { duration: 250 })), -1, true);
    } else {
      lift.value = withRepeat(withSequence(withTiming(-3, { duration: 1050 }), withTiming(0, { duration: 1050 })), -1, false);
    }
    return () => { cancelAnimation(lift); cancelAnimation(tilt); cancelAnimation(scale); };
  }, [state, reduceMotion, lift, tilt, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: lift.value },
      { rotate: `${tilt.value}deg` },
      { scale: scale.value },
    ],
  }));
  const sprite = SPRITES[memberId]?.[state] || PLACEHOLDER;
  const content = (
    <Animated.View style={[{ width: size, height: size }, animatedStyle, style]}>
      <Image source={sprite} style={{ width: '100%', height: '100%' }} resizeMode="contain" fadeDuration={0} />
      {accessories.map((item) => {
        const wearable = WEARABLES[item.asset_key || item.assetKey];
        if (!wearable) return null;
        return <Image key={item.item_id || item.id || item.asset_key} source={wearable.source} pointerEvents="none" style={[{ position: 'absolute', zIndex: 2 }, wearable.style]} resizeMode="contain" fadeDuration={0} />;
      })}
    </Animated.View>
  );
  return onPress ? <Pressable onPress={onPress}>{content}</Pressable> : content;
}
