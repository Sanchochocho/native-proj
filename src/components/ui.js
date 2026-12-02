import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../store/gameStore';
import { COLORS } from '../utils/constants';

const SoundContext = createContext(() => {});

export function SoundProvider({ children }) {
  const soundEnabled = useGameStore((s) => s.settings.sound);
  const click = useAudioPlayer(require('../../assets/sounds/sfx_click.wav'));
  const coin = useAudioPlayer(require('../../assets/sounds/sfx_coin.wav'));
  const guitar = useAudioPlayer(require('../../assets/sounds/sfx_note_guitar.wav'));
  const bass = useAudioPlayer(require('../../assets/sounds/sfx_note_bass.wav'));
  const drums = useAudioPlayer(require('../../assets/sounds/sfx_note_drums.wav'));
  const keys = useAudioPlayer(require('../../assets/sounds/sfx_note_keys.wav'));
  const success = useAudioPlayer(require('../../assets/sounds/sfx_success.wav'));
  const miss = useAudioPlayer(require('../../assets/sounds/sfx_miss.wav'));
  const unlock = useAudioPlayer(require('../../assets/sounds/sfx_unlock.wav'));
  const players = useMemo(() => ({ click, coin, guitar, bass, drums, keys, success, miss, unlock }), [click, coin, guitar, bass, drums, keys, success, miss, unlock]);
  const play = useCallback((name = 'click') => {
    if (!soundEnabled) return;
    const player = players[name] || players.click;
    if (!player) return;
    try { player.seekTo(0); player.play(); } catch (_) { /* Sound is optional and must never block gameplay. */ }
  }, [soundEnabled, players]);
  return <SoundContext.Provider value={play}>{children}</SoundContext.Provider>;
}

export function useUiSound() { return useContext(SoundContext); }

export function GameButton({ title, onPress, variant = 'primary', disabled = false, loading = false, icon, style, compact = false, sound = 'click' }) {
  const play = useUiSound();
  const bg = variant === 'primary' ? COLORS.plum : variant === 'soft' ? COLORS.roseLight : variant === 'gold' ? COLORS.goldLight : variant === 'mint' ? COLORS.mintLight : 'transparent';
  const color = variant === 'primary' ? '#FFFFFF' : COLORS.ink;
  const borderColor = variant === 'primary' || variant === 'pixel' ? COLORS.plumDark : variant === 'soft' ? '#C47F96' : variant === 'gold' ? '#B58A45' : variant === 'mint' ? '#73927B' : COLORS.plum;
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={() => { play(sound); onPress?.(); }}
      style={({ pressed }) => [{
        minHeight: compact ? 38 : 48,
        paddingHorizontal: compact ? 12 : 17,
        borderRadius: 4,
        borderWidth: 2,
        borderColor,
        backgroundColor: disabled ? '#DCD4D4' : bg,
        alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7,
        opacity: pressed ? 0.82 : 1,
        shadowColor: COLORS.plumDark,
        shadowOffset: { width: 0, height: variant === 'pixel' ? 3 : 2 },
        shadowOpacity: variant === 'pixel' ? 0.22 : 0.08,
        shadowRadius: 0,
        elevation: variant === 'pixel' ? 2 : 1,
      }, style]}
    >
      {loading ? <ActivityIndicator color={color} size="small" /> : null}
      {icon ? <Text style={{ fontSize: 16, color }}>{icon}</Text> : null}
      <Text style={{ color: disabled ? '#8F8589' : color, fontWeight: '900', fontSize: compact ? 11 : 13, letterSpacing: variant === 'pixel' ? 0.2 : 0 }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style, padding = 14 }) {
  return <View style={[{ backgroundColor: COLORS.paper, borderRadius: 4, borderWidth: 2, borderColor: '#B7A2AF', padding, shadowColor: '#4B354A', shadowOpacity: 0.13, shadowRadius: 0, shadowOffset: { width: 0, height: 3 }, elevation: 2 }, style]}>{children}</View>;
}

export function PixelPanel({ children, style, padding = 11, dark = false }) {
  return (
    <View style={[{
      padding,
      backgroundColor: dark ? COLORS.plum : '#FFF9EE',
      borderWidth: 3,
      borderColor: dark ? '#30273A' : COLORS.plumDark,
      borderRadius: 4,
      shadowColor: '#30273A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 0, elevation: 3,
    }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ title, subtitle, right }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 19, fontWeight: '900', color: COLORS.ink }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 12, color: COLORS.muted }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function ProgressBar({ value = 0, color = COLORS.rose, track = '#F0E6E1', height = 9 }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return <View style={{ height, backgroundColor: track, borderRadius: 2, overflow: 'hidden', borderWidth: 1, borderColor: '#D7C8C7' }}><View style={{ width: `${pct}%`, height: '100%', backgroundColor: color }} /></View>;
}

export function Pill({ label, color = COLORS.lavenderLight, textColor = COLORS.plum, style }) {
  return <View style={[{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 4, backgroundColor: color, alignSelf: 'flex-start', borderWidth: 1, borderColor: textColor + '22' }, style]}><Text style={{ fontSize: 9, fontWeight: '900', color: textColor, letterSpacing: 0.3 }}>{label}</Text></View>;
}

export function Screen({ children, scroll = true, contentStyle, edges = ['top'] }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={edges}>
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 26, gap: 15 }, contentStyle]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : <View style={[{ flex: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }, contentStyle]}>{children}</View>}
    </SafeAreaView>
  );
}

export function EmptyState({ emoji = '🎵', title, description, action }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Text style={{ fontSize: 34, marginBottom: 8 }}>{emoji}</Text>
      <Text style={{ fontSize: 16, color: COLORS.ink, fontWeight: '900', textAlign: 'center' }}>{title}</Text>
      <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5, maxWidth: 250 }}>{description}</Text>
      {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
    </Card>
  );
}
