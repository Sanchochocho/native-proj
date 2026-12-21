import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { EntranceView } from '../arcade/ArcadeFx';
import { useGameStore } from '../store/gameStore';
import { COLORS } from '../utils/constants';
import { useUiSound } from './ui';

const VISIBLE_MS = 3600;

const describe = (toast) => {
  if (toast.kind === 'level') return { icon: 'party', label: 'НОВЫЙ УРОВЕНЬ КЛУБА', title: `Уровень ${toast.level}!`, sound: 'levelup' };
  if (toast.kind === 'achievement') return { icon: 'trophy', label: 'НОВОЕ ДОСТИЖЕНИЕ', title: toast.title, sound: 'star' };
  return {
    icon: toast.icon,
    label: toast.type === 'weekly' ? 'ЕЖЕНЕДЕЛЬНАЯ МИССИЯ ВЫПОЛНЕНА' : 'МИССИЯ ВЫПОЛНЕНА',
    title: toast.title,
    reward: `+${toast.coins} монет · +${toast.xp} XP`,
    sound: 'success',
  };
};

// Keeps pop-ups queued while a full-screen modal is open.
export function useHoldMissionToasts(active) {
  const hold = useGameStore((s) => s.holdMissionToasts);
  useEffect(() => {
    if (!active) return undefined;
    hold(true);
    return () => hold(false);
  }, [active, hold]);
}

// Shows queued pop-ups one at a time above every screen.
export default function MissionToast() {
  const insets = useSafeAreaInsets();
  const play = useUiSound();
  const toast = useGameStore((s) => (s.toastsOnHold ? null : s.missionToasts[0] || null));
  const dismiss = useGameStore((s) => s.dismissMissionToast);
  const reduceMotion = useGameStore((s) => Boolean(s.settings.reducedAnimations));

  useEffect(() => {
    if (!toast) return undefined;
    play(describe(toast).sound);
    const timer = setTimeout(dismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
    // A new sound callback must not restart the pop-up.
  }, [toast, dismiss]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!toast) return null;
  const view = describe(toast);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, top: insets.top + 8 }}>
      <EntranceView key={toast.key} reduceMotion={reduceMotion}>
        <Pressable testID="mission-toast" accessibilityRole="alert" onPress={dismiss} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 11, borderRadius: 16, backgroundColor: COLORS.plumDark, borderWidth: 2, borderColor: COLORS.gold, elevation: 8 }}>
          <Icon name={view.icon} size={34} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: COLORS.gold, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 }}>{view.label}</Text>
            <Text style={{ color: '#FFF7EC', fontSize: 14, fontWeight: '900' }}>{view.title}</Text>
            {view.reward ? <Text style={{ color: '#E6DAE8', fontSize: 12, fontWeight: '800' }}>{view.reward}</Text> : null}
          </View>
        </Pressable>
      </EntranceView>
    </View>
  );
}
