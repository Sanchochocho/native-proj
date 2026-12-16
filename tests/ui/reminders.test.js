import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import SettingsScreen from '../../src/screens/SettingsScreen';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  getAllScheduledNotificationsAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
}));

async function renderSettings(reminders = false) {
  global.__sound = jest.fn();
  global.__navigation = { navigate: jest.fn(), goBack: jest.fn() };
  global.__store = {
    profile: { selected_member_id: 'yui' },
    settings: { sound: true, reducedAnimations: false, reminders },
    changeSetting: jest.fn(async () => {}),
  };
  await render(<SettingsScreen />);
  return global.__store;
}

beforeEach(() => {
  jest.clearAllMocks();
  Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
  Notifications.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
  Notifications.requestPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  Notifications.scheduleNotificationAsync.mockResolvedValue('daily-club-reminder');
  Notifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
});

test('enables a daily reminder after permission is granted', async () => {
  const store = await renderSettings();

  await fireEvent.press(screen.getByTestId('toggle-reminders'));

  await waitFor(() => expect(store.changeSetting).toHaveBeenCalledWith('reminders', true));
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
    identifier: 'daily-club-reminder',
    trigger: { type: 'daily', hour: 20, minute: 0, delivery: 'bestEffort' },
  }));
});

test('disables only the club reminder and keeps other scheduled notifications', async () => {
  const store = await renderSettings(true);
  Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([
    { identifier: 'unrelated', content: { title: 'Other notification' } },
    { identifier: 'legacy-club-reminder', content: { title: 'Пора заглянуть в музыкальный клуб! ♫' } },
  ]);

  await fireEvent.press(screen.getByTestId('toggle-reminders'));

  await waitFor(() => expect(store.changeSetting).toHaveBeenCalledWith('reminders', false));
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('legacy-club-reminder');
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});
