import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { IconText } from './Icon';
import PixelCharacter from './PixelCharacter';
import { LOOK } from './ClubUi';
import { COLORS } from '../utils/constants';

const TAIL = 9;
export const TAIL_SPACE = TAIL; // room to keep free above the bar

// What the chosen member says. Stands under the room, so nothing in it is
// covered; the tail points at her column.
export default function DialogueBar({ member, bond = 0, text, index, columns, width, pose = 'happy', onProfile, reduceMotion = false }) {
  const show = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) { show.setValue(1); return undefined; }
    show.setValue(0);
    const move = Animated.timing(show, { toValue: 1, duration: 220, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [text, member.id, show, reduceMotion]);

  return (
    <View testID="dialogue-bar" style={{ borderTopWidth: 3, borderTopColor: LOOK.darkDeep, backgroundColor: LOOK.cream }}>
      <View pointerEvents="none" testID="dialogue-tail" style={{ position: 'absolute', top: -TAIL - 2, left: ((index + 0.5) * width) / columns - TAIL, borderLeftWidth: TAIL, borderRightWidth: TAIL, borderBottomWidth: TAIL, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: LOOK.darkDeep }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 9 }}>
        <View style={{ width: 54, height: 54, borderRadius: 14, borderWidth: 2, borderColor: LOOK.darkDeep, backgroundColor: member.accent || '#F3D9DF', overflow: 'hidden' }}>
          <PixelCharacter memberId={member.id} state={pose} size={94} reduceMotion style={{ position: 'absolute', left: -22, top: -5 }} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, color: '#93375A', fontSize: 13, fontWeight: '900' }}>{member.shortName}</Text>
            <IconText icon="heart" size={14} style={{ color: LOOK.text, fontSize: 12, fontWeight: '800' }}>{bond}</IconText>
          </View>
          <Animated.View accessibilityLiveRegion="polite" style={{ minHeight: width < 330 ? 57 : 38, justifyContent: 'center', opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }] }}>
            <Text testID="dialogue-text" style={{ color: COLORS.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' }}>{text}</Text>
          </Animated.View>
        </View>
        <Pressable testID="dialogue-profile" accessibilityRole="button" accessibilityLabel={`Профиль: ${member.name}`} hitSlop={6} onPress={onProfile} style={({ pressed }) => ({ width: 40, height: 44, borderRadius: 12, borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, borderColor: '#93375A', backgroundColor: '#FBE0E6', alignItems: 'center', justifyContent: 'center' })}>
          <Ionicons name="chevron-forward" size={20} color="#93375A" />
        </Pressable>
      </View>
    </View>
  );
}
