// Messages and questions in the style of the game, in place of the system
// Alert. Call showDialog from anywhere; DialogHost (mounted once, above all
// screens) shows them one at a time.
import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { IconText } from './Icon';
import { useGameStore } from '../store/gameStore';
import { COLORS } from '../utils/constants';
import { PopupButton, PopupCard } from './Popup';
import { useUiSound } from './ui';

let queue = [];
let nextKey = 1;
const listeners = new Set();
const publish = (next) => { queue = next; listeners.forEach((listener) => listener()); };
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

// { title, message, tone, icon | image | wideImage | memberId, silhouette,
//   rows: [{ label, value, icon }], buttons: [{ text, style: 'cancel' | 'destructive', onPress }] }
export function showDialog(dialog) {
  publish([...queue, { tone: 'info', buttons: [{ text: 'Понятно' }], ...dialog, key: nextKey }]);
  nextKey += 1;
}
export const showError = (title, error, fallback = 'Попробуй ещё раз.') => showDialog({
  tone: 'error', title, message: (typeof error === 'string' ? error : error?.message) || fallback,
});
export const clearDialogs = () => publish([]);

const SOUNDS = { success: 'star', error: 'miss', locked: 'miss' };

export default function DialogHost() {
  const dialog = useSyncExternalStore(subscribe, () => queue[0] || null);
  const reduceMotion = useGameStore((s) => Boolean(s.settings.reducedAnimations));
  const play = useUiSound();

  const close = (button) => {
    if (!dialog || queue[0] !== dialog) return; // a second tap on the same window
    publish(queue.slice(1));
    button?.onPress?.();
  };
  const cancel = () => close(dialog?.buttons.find((button) => button.style === 'cancel') || (dialog?.buttons.length === 1 ? dialog.buttons[0] : null));
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;

  useEffect(() => {
    if (!dialog) return undefined;
    if (SOUNDS[dialog.tone]) play(SOUNDS[dialog.tone]);
    const back = BackHandler.addEventListener('hardwareBackPress', () => { cancelRef.current(); return true; });
    return () => back.remove();
    // A new sound callback must not replay the sound.
  }, [dialog]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!dialog) return null;
  const { key, message, rows, buttons, ...card } = dialog;
  const column = buttons.length > 2 || buttons.some((button) => button.text.length > 14);
  return (
    <View testID="game-dialog" accessibilityViewIsModal style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 22, backgroundColor: 'rgba(38,26,46,0.76)' }}>
      <Pressable testID="dialog-backdrop" accessible={false} importantForAccessibility="no" onPress={cancel} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <PopupCard
        key={key}
        {...card}
        subtitle={message}
        reduceMotion={reduceMotion}
        footer={(
          <View style={{ flexDirection: column ? 'column-reverse' : 'row', gap: 10 }}>
            {buttons.map((button) => (
              <PopupButton
                key={button.text}
                title={button.text}
                variant={button.style === 'destructive' ? 'danger' : button.style === 'cancel' ? 'quiet' : 'gold'}
                style={column ? undefined : { flex: 1 }}
                onPress={() => close(button)}
              />
            ))}
          </View>
        )}
      >
        {rows?.length ? (
          <View style={{ marginTop: 13, borderRadius: 12, borderWidth: 2, borderColor: '#E6D6C6', backgroundColor: '#FFFDF8' }}>
            {rows.map((row, index) => (
              <View key={row.label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 13, paddingVertical: 9, borderTopWidth: index ? 1 : 0, borderColor: '#EFE2D6' }}>
                <Text style={{ color: COLORS.muted, fontSize: 13 }}>{row.label}</Text>
                <IconText icon={row.icon} size={17} style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>{row.value}</IconText>
              </View>
            ))}
          </View>
        ) : null}
      </PopupCard>
    </View>
  );
}
