import React, { useState } from 'react';
import { Alert, Pressable, Switch, Text, View, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Pill, Screen } from '../components/ui';
import { COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';

export default function SettingsScreen() {
  const navigation = useNavigation();
  const settings = useGameStore((s) => s.settings);
  const changeSetting = useGameStore((s) => s.changeSetting);
  const [saving, setSaving] = useState(false);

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
        Alert.alert('Разрешение не получено', 'Приложение продолжит работать. Напоминания можно включить позже в настройках устройства.');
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
      Alert.alert('Напоминания недоступны', e.message || 'Попробуй включить их позже.');
    } finally { setSaving(false); }
  };

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ionicons name="arrow-back" size={18} color={COLORS.ink} /><Text style={{ color: COLORS.ink, fontWeight: '800', fontSize: 13 }}>Назад</Text></Pressable>
      <View><Text style={{ color: COLORS.muted, fontSize: 11 }}>PREFERENCES</Text><Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Настройки</Text></View>
      <Card padding={0}>
        <SettingRow icon="volume-high-outline" title="Звуки интерфейса" description="Короткий оригинальный звук при нажатиях." value={settings.sound} onChange={(value) => changeSetting('sound', value)} />
        <Divider />
        <SettingRow icon="sparkles-outline" title="Уменьшить анимации" description="Отключает покачивание и прыжки персонажей." value={settings.reducedAnimations} onChange={(value) => changeSetting('reducedAnimations', value)} />
        <Divider />
        <SettingRow icon="notifications-outline" title="Ежедневное напоминание" description="Один локальный сигнал в 20:00 по времени устройства." value={settings.reminders} onChange={updateReminder} disabled={saving} />
      </Card>
      <Card>
        <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>О приложении</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}><Text style={{ color: COLORS.muted, fontSize: 11 }}>Название</Text><Text style={{ color: COLORS.ink, fontSize: 11, fontWeight: '800' }}>After School Quest</Text></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}><Text style={{ color: COLORS.muted, fontSize: 11 }}>Версия</Text><Pill label="1.1.0" /></View>
        <Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, marginTop: 12 }}>Все обязательные игровые функции доступны офлайн. Разрешение на уведомления необязательно и может быть отозвано в настройках устройства.</Text>
      </Card>
    </Screen>
  );
}

function Divider() { return <View style={{ height: 1, backgroundColor: COLORS.line, marginHorizontal: 14 }} />; }
function SettingRow({ icon, title, description, value, onChange, disabled }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14 }}><View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.lavenderLight, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={19} color={COLORS.plum} /></View><View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{title}</Text><Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 14, marginTop: 3 }}>{description}</Text></View><Switch value={Boolean(value)} onValueChange={onChange} disabled={disabled} trackColor={{ false: '#DCCFD1', true: '#D99BA8' }} thumbColor={value ? COLORS.plum : '#F9F4F0'} /></View>;
}
