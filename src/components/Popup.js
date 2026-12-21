// The look of every pop-up window of the game: a club ticket with a coloured
// top, a round badge and chunky buttons.
import React, { useEffect, useRef } from 'react';
import { Animated, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Icon from './Icon';
import { useGameStore } from '../store/gameStore';
import { COLORS } from '../utils/constants';
import PixelCharacter from './PixelCharacter';
import { GameButton } from './ui';

export const POPUP_TONES = {
  info: { top: '#B9A3D6', ring: '#EEE8F6', icon: 'note' },
  question: { top: '#E7A5BC', ring: '#FBE4EB', icon: 'question' },
  success: { top: '#F0C970', ring: '#FFF1CC', icon: 'party' },
  error: { top: '#D98F98', ring: '#FBE3E4', icon: 'sad' },
  danger: { top: '#D06A78', ring: '#FBDDE0', icon: 'warning' },
  locked: { top: '#8E7CA6', ring: '#DDD3E8', icon: 'lock' },
};
const BADGE = 88;

export function PopupButton({ variant = 'gold', ...props }) {
  return <GameButton variant={variant} {...props} />;
}

function TopMarks({ names }) {
  return <View style={{ flexDirection: 'row', gap: 9, opacity: 0.7 }}>{names.map((name) => <Icon key={name} name={name} tint="#FFFFFF" size={20} />)}</View>;
}

function Badge({ tone, icon, image, wideImage, memberId, silhouette, reduceMotion }) {
  if (wideImage) return <Image source={wideImage} style={{ width: 138, height: BADGE, borderRadius: 12, borderWidth: 4, borderColor: COLORS.plumDark }} resizeMode="cover" fadeDuration={0} />;
  return (
    <View style={{ width: BADGE, height: BADGE, borderRadius: BADGE / 2, borderWidth: 4, borderColor: COLORS.plumDark, backgroundColor: tone.ring, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {memberId ? <PixelCharacter memberId={memberId} size={112} state={silhouette ? 'idle' : 'happy'} silhouette={silhouette} reduceMotion={reduceMotion} style={{ marginTop: 34 }} />
        : image ? <Image source={image} style={{ width: 58, height: 58 }} resizeMode="contain" fadeDuration={0} />
          : <Icon name={icon || tone.icon} size={54} />}
    </View>
  );
}

export function PopupCard({ tone: toneName = 'info', icon, image, wideImage, memberId, silhouette, title, subtitle, children, footer, reduceMotion = false, testID }) {
  const tone = POPUP_TONES[toneName] || POPUP_TONES.info;
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const badge = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return undefined;
    const show = Animated.stagger(110, [
      Animated.spring(enter, { toValue: 1, speed: 15, bounciness: 11, useNativeDriver: true }),
      Animated.spring(badge, { toValue: 1, speed: 11, bounciness: 17, useNativeDriver: true }),
    ]);
    show.start();
    return () => show.stop();
  }, [enter, badge, reduceMotion]);

  return (
    <Animated.View testID={testID} style={{ width: '100%', maxWidth: 380, alignSelf: 'center', flexShrink: 1, paddingTop: 30, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) }, { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }] }}>
      <View style={{ flexShrink: 1, borderRadius: 22, borderWidth: 3, borderBottomWidth: 8, borderColor: COLORS.plumDark, backgroundColor: '#FFF9EE', overflow: 'hidden' }}>
        <View style={{ height: 46, backgroundColor: tone.top, borderBottomWidth: 3, borderColor: COLORS.plumDark, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
          <TopMarks names={['fx_note', 'fx_notes']} />
          <TopMarks names={['fx_notes', 'fx_star']} />
        </View>
        <View style={{ flexShrink: 1, paddingTop: 34, paddingHorizontal: 18, paddingBottom: 16 }}>
          <Text accessibilityRole="header" style={{ color: COLORS.ink, fontSize: 20, lineHeight: 25, fontWeight: '900', textAlign: 'center' }}>{title}</Text>
          {subtitle ? <Text style={{ color: COLORS.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 7 }}>{subtitle}</Text> : null}
          {children}
          {footer ? <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#DCCBD3' }}>{footer}</View> : null}
        </View>
      </View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', transform: [{ scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }, { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ['-18deg', '0deg'] }) }] }}>
        <Badge tone={tone} icon={icon} image={image} wideImage={wideImage} memberId={memberId} silhouette={silhouette} reduceMotion={reduceMotion} />
      </Animated.View>
    </Animated.View>
  );
}

// A window with its own contents: pickers and forms.
export function PopupModal({ visible, onClose, children, scroll = false, ...card }) {
  const reduceMotion = useGameStore((s) => Boolean(s.settings.reducedAnimations));
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 48, backgroundColor: 'rgba(38,26,46,0.76)' }}>
          <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <PopupCard {...card} reduceMotion={reduceMotion}>
            {scroll ? <ScrollView style={{ flexShrink: 1, marginTop: 14 }} contentContainerStyle={{ gap: 9, paddingBottom: 2 }} showsVerticalScrollIndicator={false}>{children}</ScrollView> : children}
          </PopupCard>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

