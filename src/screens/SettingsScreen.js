import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ListeningWave } from '../arcade/ArcadeFx';
import { HeroPanel, IconTile, LOOK, PageHeader, Panel, Spotlight, ToggleSwitch } from '../components/ClubUi';
import { showDialog, showError } from '../components/GameDialog';
import PixelCharacter from '../components/PixelCharacter';
import { Screen, useUiSound } from '../components/ui';
import { INSTRUMENT_SOUNDS } from '../utils/characters';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { version as VERSION } from '../../package.json';

const INSTRUMENTS = [
  { sound: 'guitar', icon: '🎸', label: 'Гитара', color: '#F9D9C2' },
  { sound: 'bass', icon: '🎵', label: 'Бас', color: '#D6DFF2' },
  { sound: 'drums', icon: '🥁', label: 'Барабан', color: '#F8E6B8' },
  { sound: 'keys', icon: '🎹', label: 'Клавиши', color: '#E9DCF3' },
];

export default function SettingsScreen() {
  const navigation = useNavigation();
  const settings = useGameStore((s) => s.settings);
  const changeSetting = useGameStore((s) => s.changeSetting);
  const [saving, setSaving] = useState(false);
  const play = useUiSound();
  const memberId = useGameStore((s) => s.profile?.selected_member_id);
  const member = MEMBERS.find((entry) => entry.id === memberId) || MEMBERS[0];

  const updateReminder = async (enabled) => {
    setSaving(true);
    try {
      const Notifications = await import('expo-notifications');
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      if (!enabled) {
        await Notifications.cancelAllScheduledNotificationsAsync();
        await changeSetting('reminders', false);
        return;
      }
      const permission = await Notifications.requestPermissionsAsync();
      if (!permission.granted) {
        await changeSetting('reminders', false);
        showDialog({ icon: '🔕', title: 'Уведомления выключены', message: 'Играть можно и без них. Разрешить уведомления можно позже в настройках телефона.' });
        return;
      }
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('club-reminders', {
          name: 'Напоминания клуба',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
      await Notifications.cancelAllScheduledNotificationsAsync();
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Пора заглянуть в музыкальный клуб! ♫',
          body: 'У тебя есть небольшие задания на сегодня. Сделай ещё один шаг к своей цели.',
          sound: true,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 20, minute: 0, ...(Platform.OS === 'android' ? { channelId: 'club-reminders' } : {}) },
      });
      await changeSetting('reminders', true);
    } catch (e) {
      await changeSetting('reminders', false);
      showError('Напоминания недоступны', e, 'Попробуй включить их позже.');
    } finally { setSaving(false); }
  };

  const line = !settings.sound ? 'Тсс… Репетируем в тишине.' : settings.reducedAnimations ? 'Спокойный режим: стою смирно!' : 'Раз-два, раз-два, проверка звука!';
  const playing = settings.sound && !settings.reducedAnimations;

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / SETUP" title="Настройки" subtitle="Настрой клуб под себя." onBack={() => navigation.goBack()} />

      <HeroPanel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 112, height: 112, alignItems: 'center', justifyContent: 'center' }}>
            <Spotlight color={member.accent} size={124} />
            <PixelCharacter testID="settings-member" accessibilityLabel={`Проверить анимацию: ${member.shortName}`} memberId={member.id} size={108} state={playing ? 'practice' : 'idle'} reduceMotion={settings.reducedAnimations} shadow onPress={() => play(INSTRUMENT_SOUNDS[member.id])} />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ borderRadius: 12, backgroundColor: LOOK.cream, paddingHorizontal: 11, paddingVertical: 9 }}>
              <Text testID="settings-line" style={{ color: COLORS.plumDark, fontSize: 13, lineHeight: 18, fontWeight: '800' }}>{line}</Text>
            </View>
            <View style={{ height: 44, justifyContent: 'center', overflow: 'hidden' }}><ListeningWave active={settings.sound} reduceMotion={settings.reducedAnimations} /></View>
          </View>
        </View>
      </HeroPanel>

      <Panel title="Звук и движение" icon="🎚️" accent="#EBDDF0" bodyStyle={{ padding: 0 }}>
        <SettingRow testID="toggle-sound" icon="🔊" color="#F8E3C4" title="Звуки" description="Кнопки, инструменты и мини-игры." value={settings.sound} onChange={(value) => changeSetting('sound', value)} />
        <View style={{ flexDirection: 'row', gap: 7, paddingHorizontal: 14, paddingBottom: 14 }}>
          {INSTRUMENTS.map((item) => (
            <Pressable key={item.sound} testID={`try-${item.sound}`} accessibilityRole="button" accessibilityLabel={`Послушать: ${item.label}`} disabled={!settings.sound} onPress={() => play(item.sound)} style={({ pressed }) => ({ flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 12, borderWidth: 2, borderBottomWidth: pressed ? 2 : 4, marginTop: pressed ? 2 : 0, borderColor: COLORS.plumDark, backgroundColor: item.color, opacity: settings.sound ? 1 : 0.4 })}>
              <Text style={{ fontSize: 20 }}>{item.icon}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.plumDark, fontSize: 11, fontWeight: '900' }}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Divider />
        <SettingRow testID="toggle-motion" icon="🍃" color="#DCEFE0" title="Уменьшить анимации" description="Персонажи стоят спокойно, радио и окна открываются без эффектов." value={settings.reducedAnimations} onChange={(value) => changeSetting('reducedAnimations', value)} />
      </Panel>

      <Panel title="Напоминания" icon="🔔" accent="#F9E7BF" bodyStyle={{ padding: 0 }}>
        <SettingRow testID="toggle-reminders" icon="⏰" color="#FBE0E6" title="Позвать в клуб" description={settings.reminders ? 'Придёт каждый день в 20:00.' : 'Одно уведомление в день, в 20:00.'} value={settings.reminders} onChange={updateReminder} disabled={saving} />
      </Panel>

      <Panel title="Об игре" icon="🎸" accent="#DDE9F2">
        <InfoRow label="Название" value="After School Quest" />
        <InfoRow label="Версия" value={VERSION} />
        <Text style={{ color: LOOK.text, fontSize: 12, lineHeight: 18, marginTop: 10 }}>Игра работает без интернета, он нужен только для мирового рейтинга. Уведомления включать необязательно.</Text>
      </Panel>
    </Screen>
  );
}

function Divider() { return <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#E6D8DF', marginHorizontal: 14 }} />; }

function InfoRow({ label, value }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
      <Text style={{ color: LOOK.text, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>{value}</Text>
    </View>
  );
}

function SettingRow({ icon, color, title, description, value, onChange, disabled, testID }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
      <IconTile icon={icon} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.ink, fontSize: 15, fontWeight: '900' }}>{title}</Text>
        <Text style={{ color: LOOK.text, fontSize: 12, lineHeight: 17, marginTop: 2 }}>{description}</Text>
      </View>
      <ToggleSwitch testID={testID} label={title} value={value} onChange={onChange} disabled={disabled} />
    </View>
  );
}
