// Notes, hearts and stars flying out of a point. Mount it with a new key for
// every burst; both ends of the animation are transparent.
import { ICONS } from '../utils/icons';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';

export default function Burst({ size, glyphs, colors, count = 8 }) {
  const progress = useRef(new Animated.Value(0)).current;
  const bits = useMemo(() => Array.from({ length: count }, (_, index) => {
    const angle = Math.PI * (1.12 + (0.76 * index) / Math.max(1, count - 1)); // a fan above the head
    const reach = size * (0.5 + ((index * 37) % 10) / 28);
    return {
      x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, turn: `${index % 2 ? 40 : -40}deg`,
      glyph: glyphs[index % glyphs.length], color: colors[index % colors.length], side: Math.round(Math.max(11, size * (0.13 + (index % 3) * 0.035))),
    };
  }), [size, glyphs, colors, count]);

  useEffect(() => {
    const fly = Animated.timing(progress, { toValue: 1, duration: 1050, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    fly.start();
    return () => fly.stop();
  }, [progress]);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 4 }}>
      <Animated.View style={{ position: 'absolute', width: size * 0.7, height: size * 0.7, borderRadius: size, borderWidth: 3, borderColor: colors[0], opacity: progress.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 0.8, 0, 0] }), transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.7] }) }] }} />
      {bits.map((bit, index) => (
        <Animated.Image
          key={index}
          source={ICONS[bit.glyph]}
          fadeDuration={0}
          style={{
            position: 'absolute', width: bit.side, height: bit.side, tintColor: bit.color,
            opacity: progress.interpolate({ inputRange: [0, 0.08, 0.65, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, bit.x] }) },
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, bit.y] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', bit.turn] }) },
              { scale: progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.3, 1.15, 0.9] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
