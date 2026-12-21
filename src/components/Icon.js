import React from 'react';
import { Image, Text, View } from 'react-native';
import { ICONS } from '../utils/icons';

// A picture from the icon set, by name. An unknown name draws nothing.
export default function Icon({ name, size = 20, tint, style, testID }) {
  const source = ICONS[name];
  if (!source) return null;
  return <Image testID={testID} source={source} resizeMode="contain" fadeDuration={0} style={[{ width: size, height: size }, tint ? { tintColor: tint } : null, style]} />;
}

// A line of text with a picture before it (or after it).
export function IconText({ icon, size = 16, gap = 5, after = false, tint, style, containerStyle, children, ...text }) {
  return (
    <View style={[{ flexDirection: after ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: after ? 'flex-end' : 'flex-start', maxWidth: '100%', gap }, containerStyle]}>
      <Icon name={icon} size={size} tint={tint} />
      <Text {...text} style={[{ flexShrink: 1 }, style]}>{children}</Text>
    </View>
  );
}
