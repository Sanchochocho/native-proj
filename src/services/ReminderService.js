import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const REMINDER_ID = 'daily-club-reminder';
const REMINDER_TITLE = 'Пора заглянуть в музыкальный клуб! ♫';

function assertNotificationSupport() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('Напоминания доступны на Android и iOS.');
  }
  const requiredMethods = [
    'getAllScheduledNotificationsAsync', 'getPermissionsAsync', 'requestPermissionsAsync',
    'scheduleNotificationAsync', 'cancelScheduledNotificationAsync',
  ];
  const missing = requiredMethods.find((name) => typeof Notifications[name] !== 'function');
  if (missing) throw new Error(`Уведомления недоступны: ${missing}.`);
}

function configureNotificationHandler() {
  if (typeof Notifications.setNotificationHandler !== 'function') return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (_) {
    // Scheduling still works when a runtime does not support foreground handlers.
  }
}

async function cancelClubReminder() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const reminders = scheduled.filter((request) => (
    request.identifier === REMINDER_ID
    || request.content?.data?.reminderId === REMINDER_ID
    || request.content?.title === REMINDER_TITLE
  ));
  await Promise.all(reminders.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
}

export async function disableDailyClubReminder() {
  assertNotificationSupport();
  await cancelClubReminder();
}

export async function enableDailyClubReminder() {
  assertNotificationSupport();
  configureNotificationHandler();

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain !== false) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) {
    return { granted: false, canAskAgain: permission.canAskAgain };
  }

  await cancelClubReminder();
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: REMINDER_TITLE,
      body: 'В клубе тебя ждут новые задания. Сделай ещё один шаг к своей цели.',
      sound: true,
      data: { reminderId: REMINDER_ID },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes?.DAILY || 'daily',
      hour: 20,
      minute: 0,
      delivery: 'bestEffort',
    },
  });
  return { granted: true };
}
