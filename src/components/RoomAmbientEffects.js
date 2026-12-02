import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

function FloatingMark({ symbol, left, top, delay = 0, reduceMotion = false, color = '#FFF4DE' }) {
  const lift = useSharedValue(0);
  const opacity = useSharedValue(0.55);
  useEffect(() => {
    cancelAnimation(lift);
    cancelAnimation(opacity);
    if (reduceMotion) {
      lift.value = 0;
      opacity.value = 0.65;
      return;
    }
    lift.value = withDelay(delay, withRepeat(withSequence(
      withTiming(-11, { duration: 1300 }),
      withTiming(1, { duration: 1300 })
    ), -1, false));
    opacity.value = withDelay(delay, withRepeat(withSequence(
      withTiming(0.95, { duration: 850 }),
      withTiming(0.25, { duration: 850 })
    ), -1, true));
    return () => { cancelAnimation(lift); cancelAnimation(opacity); };
  }, [delay, reduceMotion, lift, opacity]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }], opacity: opacity.value }));
  return <Animated.Text style={[{ position: 'absolute', left, top, color, fontSize: 18, fontWeight: '900', textShadowColor: '#4E3B50', textShadowRadius: 2 }, style]}>{symbol}</Animated.Text>;
}

export default function RoomAmbientEffects({ reduceMotion = false }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <FloatingMark symbol="♪" left="31%" top="38%" delay={0} reduceMotion={reduceMotion} color="#FFF1D1" />
      <FloatingMark symbol="♫" left="72%" top="23%" delay={450} reduceMotion={reduceMotion} color="#FFE7EB" />
      <FloatingMark symbol="✦" left="53%" top="13%" delay={900} reduceMotion={reduceMotion} color="#FFF4D9" />
    </View>
  );
}
