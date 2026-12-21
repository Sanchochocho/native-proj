// Shared parts of the pages: header, panels, rows, chips, switch and meters.
// Buttons, cards and tags are in ui.js.
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Icon from './Icon';
import { COLORS, LOOK } from '../utils/constants';
import { cardStyle, Pill as Tag, ProgressBar as Meter, useUiSound } from './ui';

export { LOOK, Meter, Tag };

export function PageHeader({ eyebrow, title, subtitle, onBack, right }) {
  const play = useUiSound();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {onBack ? (
        <Pressable testID="page-back" accessibilityRole="button" accessibilityLabel="Назад" hitSlop={8} onPress={() => { play('click'); onBack(); }} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 13, borderWidth: 2, borderBottomWidth: pressed ? 2 : 5, marginTop: pressed ? 3 : 0, borderColor: COLORS.plumDark, backgroundColor: pressed ? '#F1E3D3' : '#FFFDF8', alignItems: 'center', justifyContent: 'center' })}>
          <Ionicons name="arrow-back" size={21} color={COLORS.plumDark} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: '#A0657C', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 }}>{eyebrow}</Text>
        <Text accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit style={{ color: COLORS.ink, fontSize: 26, lineHeight: 33, fontWeight: '900', marginTop: 1 }}>{title}</Text>
        {subtitle ? <Text style={{ color: LOOK.text, fontSize: 13, lineHeight: 18, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

export function Panel({ title, icon, right, accent = '#E7D8E6', children, style, bodyStyle, testID }) {
  return (
    <View testID={testID} style={[cardStyle(), { overflow: 'hidden' }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: accent, borderBottomWidth: 2, borderColor: COLORS.plumDark }}>
          {icon ? <Icon name={icon} size={20} /> : null}
          <Text style={{ flex: 1, color: COLORS.plumDark, fontSize: 14, fontWeight: '900' }}>{title}</Text>
          {right ? <View>{right}</View> : null}
        </View>
      ) : null}
      <View style={[{ padding: 14 }, bodyStyle]}>{children}</View>
    </View>
  );
}

// Dark panel at the top of a page.
export function HeroPanel({ children, style, testID }) {
  return <View testID={testID} style={[{ borderRadius: 20, borderWidth: 3, borderBottomWidth: 8, borderColor: LOOK.darkDeep, backgroundColor: LOOK.dark, padding: 14, overflow: 'hidden' }, style]}>{children}</View>;
}

// Square picture at the left of a row.
export function IconTile({ icon, color = '#F8E3C4', size = 46, children }) {
  return <View style={{ width: size, height: size, borderRadius: 13, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>{children || <Icon name={icon} size={Math.round(size * 0.62)} />}</View>;
}

// Card with a picture, two lines of text and something on the right.
export function RowCard({ icon, color, tile, title, subtitle, right, children, onPress, testID }) {
  const play = useUiSound();
  const content = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {tile || <IconTile icon={icon} color={color} />}
        <View style={{ flex: 1 }}>
          <Text style={{ color: COLORS.ink, fontSize: 15, lineHeight: 20, fontWeight: '900' }}>{title}</Text>
          {subtitle ? <Text style={{ color: LOOK.text, fontSize: 12, lineHeight: 17, marginTop: 1 }}>{subtitle}</Text> : null}
        </View>
        {right ? <View>{right}</View> : null}
      </View>
      {children}
    </>
  );
  if (!onPress) return <View testID={testID} style={[cardStyle(), { padding: 12 }]}>{content}</View>;
  return <Pressable testID={testID} accessibilityRole="button" onPress={() => { play('click'); onPress(); }} style={({ pressed }) => [cardStyle(pressed), { padding: 12 }]}>{content}</Pressable>;
}

// One of several choices: tabs and filters.
export function Chip({ label, selected, onPress, style, testID }) {
  const play = useUiSound();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: Boolean(selected) }} onPress={() => { play('click'); onPress(); }} style={[{ minHeight: 42, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 2, borderColor: selected ? LOOK.darkDeep : '#8E7A90', backgroundColor: selected ? LOOK.dark : '#FFFDF8' }, style]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: selected ? LOOK.gold : COLORS.plum, fontSize: 13, fontWeight: '900' }}>{label}</Text>
    </Pressable>
  );
}

const NEEDS = [
  { key: 'hunger', label: 'Сытость', icon: 'onigiri', color: '#EDB65C' },
  { key: 'energy', label: 'Энергия', icon: 'bolt', color: '#7FB4CF' },
  { key: 'mood', label: 'Настроение', icon: 'heart', color: '#DF7F9A' },
];
export function NeedMeters({ care }) {
  return (
    <View style={{ gap: 11 }}>
      {NEEDS.map((need) => (
        <View key={need.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={need.icon} size={26} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '800' }}>{need.label}</Text><Text style={{ color: LOOK.text, fontSize: 13 }}>{care[need.key]}%</Text></View>
            <Meter value={care[need.key]} color={need.color} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ToggleSwitch({ value, onChange, disabled = false, label, testID }) {
  const play = useUiSound();
  const knob = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    const slide = Animated.spring(knob, { toValue: value ? 1 : 0, speed: 22, bounciness: 9, useNativeDriver: true });
    slide.start();
    return () => slide.stop();
  }, [value, knob]);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: Boolean(value), disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={() => { play('click'); onChange(!value); }}
      style={{ width: 62, height: 34, borderRadius: 17, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: value ? '#8CC79B' : '#D8CBD3', justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}
    >
      {value ? <Icon name="fx_note" tint="#24482F" size={15} style={{ position: 'absolute', left: 8 }} /> : <Text style={{ position: 'absolute', right: 9, color: '#6F6074', fontSize: 12, fontWeight: '900' }}>–</Text>}
      <Animated.View style={{ width: 26, height: 26, marginLeft: 2, borderRadius: 13, borderWidth: 2, borderColor: COLORS.plumDark, backgroundColor: '#FFFDF8', transform: [{ translateX: knob.interpolate({ inputRange: [0, 1], outputRange: [0, 28] }) }] }} />
    </Pressable>
  );
}

// Soft coloured rings behind a character.
export function Spotlight({ color, size }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {[1, 0.74, 0.48].map((scale) => <View key={scale} style={{ position: 'absolute', width: size * scale, height: size * scale, borderRadius: size, backgroundColor: color, opacity: 0.2 }} />)}
    </View>
  );
}
