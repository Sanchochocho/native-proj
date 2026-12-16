// Pop-up windows, the live characters and the pages built around them.
import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import DialogHost, { clearDialogs, showDialog, showError } from '../../src/components/GameDialog';
import ClubRoomScreen from '../../src/screens/ClubRoomScreen';
import MemberDetailsScreen from '../../src/screens/MemberDetailsScreen';
import MembersScreen from '../../src/screens/MembersScreen';
import ProfileScreen from '../../src/screens/ProfileScreen';
import SettingsScreen from '../../src/screens/SettingsScreen';
import ShopScreen from '../../src/screens/ShopScreen';
import { DIALOGUES, MOTIONS, pickLine, reactionFor } from '../../src/utils/characters';
import { MEMBERS } from '../../src/utils/constants';

jest.mock('expo-notifications', () => ({ cancelAllScheduledNotificationsAsync: jest.fn(async () => {}) }));
let mockMember = 'yui';
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => global.__navigation, useIsFocused: () => true, useFocusEffect: () => {},
  useRoute: () => ({ params: { memberId: mockMember } }),
}));
jest.mock('../../src/components/RoomAmbientEffects', () => () => null); // animated natively
// The real character needs the native animation thread; here a pressable stand-in.
jest.mock('../../src/components/PixelCharacter', () => {
  const ReactLib = require('react');
  const { Pressable } = require('react-native');
  return function Character({ testID, memberId, state, silhouette, onPress }) {
    return ReactLib.createElement(Pressable, { testID: testID || `${silhouette ? 'shadow' : 'character'}-${memberId}`, accessibilityHint: state, onPress });
  };
});

const makeStore = () => ({
  profile: { nickname: 'Саня', selected_member_id: 'yui', created_at: '2026-12-01T10:00:00.000Z' },
  club: { coins: 200, total_xp: 120, total_completed_quests: 4 },
  members: MEMBERS.map((member) => ({ id: member.id, is_unlocked: ['yui', 'mio'].includes(member.id) ? 1 : 0, bond_points: member.id === 'yui' ? 30 : 0 })),
  care: [{ member_id: 'yui', hunger: 75, energy: 60, mood: 45 }],
  inventory: [{ item_id: 'pastel_ribbon', asset_key: 'pastel_ribbon', name: 'Пастельная лента', slot: 'hair', target_type: 'member', is_equipped: 1, equipped_member_id: 'yui' }],
  items: [{ id: 'tea_set', name: 'Чайный набор', category: 'room', price: 60, required_level: 1, asset_key: 'tea_set', slot: 'table', target_type: 'room' }],
  foodStock: [], achievements: [{ code: 'a', unlockedAt: '2026-12-02' }, { code: 'b', unlockedAt: null }], gacha: { pulls_since_character: 12, total_pulls: 12 },
  settings: { sound: true, reducedAnimations: false, reminders: false }, busy: false,
  holdMissionToasts: jest.fn(), pullCharacters: jest.fn(),
  changeNickname: jest.fn(async () => {}), resetProgress: jest.fn(async () => {}), changeSetting: jest.fn(async () => {}),
  chooseDefaultMember: jest.fn(async () => {}), buyItem: jest.fn(async () => ({})), buyCareFood: jest.fn(async () => ({ stock: 1 })),
});

beforeEach(() => {
  jest.useFakeTimers();
  mockMember = 'yui';
  global.__sound = jest.fn();
  global.__navigation = { navigate: jest.fn(), goBack: jest.fn() };
  global.__store = makeStore();
  jest.spyOn(console, 'error');
});
afterEach(async () => {
  await act(async () => { clearDialogs(); });
  expect(console.error).not.toHaveBeenCalled();
  console.error.mockRestore();
  jest.useRealTimers();
});

const page = (Screen) => render(<><Screen /><DialogHost /></>);
const tap = (text) => fireEvent.press(screen.getByText(text));
const show = (dialog) => act(async () => { showDialog(dialog); });

describe('dialogs', () => {
  test('wait for each other and run the pressed button once', async () => {
    const buy = jest.fn();
    await render(<DialogHost />);
    expect(screen.queryByTestId('game-dialog')).toBeNull();
    await show({ title: 'Купить?', rows: [{ label: 'Цена', value: '60' }], buttons: [{ text: 'Отмена', style: 'cancel' }, { text: 'Купить', onPress: buy }] });
    await act(async () => { showError('Ошибка', new Error('Нет связи')); });
    expect(screen.getByText('Цена')).toBeTruthy();
    expect(screen.queryByText('Нет связи')).toBeNull();
    await tap('Купить');
    expect(buy).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Нет связи')).toBeTruthy();
    expect(global.__sound).toHaveBeenCalledWith('miss');
    await tap('Понятно');
    expect(screen.queryByTestId('game-dialog')).toBeNull();
  });

  test('the backdrop and the back button mean «cancel», never the action', async () => {
    const handlers = [];
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((name, handler) => { handlers.push(handler); return { remove: jest.fn() }; });
    const reset = jest.fn();
    const buttons = [{ text: 'Отмена', style: 'cancel' }, { text: 'Сбросить', style: 'destructive', onPress: reset }];
    await render(<DialogHost />);
    await show({ title: 'Сбросить?', buttons });
    await fireEvent.press(screen.getByTestId('dialog-backdrop', { includeHiddenElements: true }));
    expect(screen.queryByTestId('game-dialog')).toBeNull();
    await show({ title: 'Сбросить?', buttons });
    let handled;
    await act(async () => { handled = handlers[handlers.length - 1](); });
    expect(handled).toBe(true);
    expect(screen.queryByTestId('game-dialog')).toBeNull();
    expect(reset).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test('shop: the question shows the price and the rest, then the purchase is confirmed', async () => {
    await page(ShopScreen);
    await tap(/^Купить · 60/);
    expect(screen.getByText('◉ 140')).toBeTruthy();
    expect(global.__store.buyItem).not.toHaveBeenCalled();
    await tap('Купить');
    expect(global.__store.buyItem).toHaveBeenCalledWith('tea_set');
    expect(screen.getByText('Покупка успешна!')).toBeTruthy();
  });
});

describe('characters', () => {
  test('everyone has her own moves, and lines never repeat twice in a row', () => {
    MEMBERS.forEach(({ id }) => {
      expect(MOTIONS[id].reactions).toHaveLength(3);
      expect(new Set([0, 1, 2].map((index) => reactionFor(id, index))).size).toBe(3);
      expect(reactionFor(id, 3)).toBe(reactionFor(id, 0));
      DIALOGUES[id].forEach((line) => [0, 0.5, 0.999].forEach((value) => expect(pickLine(id, line, () => value)).not.toBe(line)));
    });
  });
});

describe('club room', () => {
  beforeEach(() => {
    Object.assign(global.__store, {
      quests: [], dailyCheckinClaimed: true, refreshCare: jest.fn(async () => {}), careForMember: jest.fn(), claimDailyClubVisit: jest.fn(), equipItem: jest.fn(), unequipItem: jest.fn(),
      inventory: [
        { item_id: 'metronome', asset_key: 'metronome', slot: 'table', target_type: 'room', is_equipped: 1 },
        { item_id: 'evening_room_bg', asset_key: 'evening_room_bg', name: 'Вечер', slot: 'background', target_type: 'room', is_equipped: 1 },
      ],
    });
  });

  test('lines are shown under the room, never over it', async () => {
    await page(ClubRoomScreen);
    const stage = within(screen.getByTestId('club-stage'));
    expect(stage.queryByTestId('dialogue-text')).toBeNull();
    const tail = screen.getByTestId('dialogue-tail').props.style.left;
    await fireEvent.press(screen.getByTestId('club-mio'));
    expect(DIALOGUES.mio).toContain(screen.getByTestId('dialogue-text').props.children);
    expect(screen.getByTestId('dialogue-tail').props.style.left).toBeGreaterThan(tail); // points at her now
    await fireEvent.press(screen.getByTestId('dialogue-profile'));
    expect(global.__navigation.navigate).toHaveBeenCalledWith('MemberDetails', { memberId: 'mio' });
  });

  test('furniture stands in the room on its own spot', async () => {
    await page(ClubRoomScreen);
    const style = within(screen.getByTestId('club-stage')).getByTestId('room-metronome', { includeHiddenElements: true }).props.style;
    expect(style.width / style.height).toBeCloseTo(202 / 256, 5);
  });
});

describe('heroes', () => {
  test('a member opens her page; a hidden one explains how to get her', async () => {
    await page(MembersScreen);
    expect(screen.getByText('2 из 5')).toBeTruthy();
    expect(screen.getAllByText('???')).toHaveLength(3);
    await fireEvent.press(screen.getByTestId('member-mio'));
    expect(global.__navigation.navigate).toHaveBeenCalledWith('MemberDetails', { memberId: 'mio' });
    expect(global.__sound).toHaveBeenCalledWith('bass');
    await fireEvent.press(screen.getByTestId('member-azusa'));
    expect(screen.getByText('Она ещё не в клубе')).toBeTruthy();
    expect(screen.getByText('88')).toBeTruthy(); // pulls left until the guarantee
    expect(screen.queryByText(/Адзуса/)).toBeNull();
  });

  test('details: she answers a tap, changes the pose and shows friendship, needs and clothes', async () => {
    await page(MemberDetailsScreen);
    await fireEvent.press(screen.getByTestId('member-hero'));
    expect(DIALOGUES.yui).toContain(screen.getByTestId('member-line').props.children);
    expect(global.__sound).toHaveBeenCalledWith('guitar');
    await fireEvent.press(screen.getByTestId('pose-practice'));
    expect(screen.getByTestId('member-hero').props.accessibilityHint).toBe('practice');
    expect(screen.getByText('До следующего ранга: 30')).toBeTruthy();
    expect(screen.getByText('45%')).toBeTruthy();
    expect(screen.getByText('Пастельная лента')).toBeTruthy();
    expect(screen.queryByTestId('make-focus')).toBeNull(); // already in focus
  });

  test('details: another member can be taken into focus', async () => {
    mockMember = 'mio';
    await page(MemberDetailsScreen);
    await fireEvent.press(screen.getByTestId('make-focus'));
    expect(global.__store.chooseDefaultMember).toHaveBeenCalledWith('mio');
    expect(screen.getByText('Мио в фокусе!')).toBeTruthy();
  });

  test('details of a hidden member do not give her away', async () => {
    mockMember = 'ritsu';
    await page(MemberDetailsScreen);
    expect(screen.getByTestId('shadow-ritsu')).toBeTruthy();
    expect(screen.queryByText(/Рицу/)).toBeNull();
  });
});

describe('«Ещё» and settings', () => {
  test('the menu leads to every page and shows real numbers', async () => {
    await page(ProfileScreen);
    expect(screen.getByText('Открыто 1 из 2')).toBeTruthy();
    expect(screen.getByText('2/5')).toBeTruthy();
    for (const route of ['Achievements', 'Leaderboard', 'Inventory', 'Settings']) {
      await fireEvent.press(screen.getByTestId(`menu-${route}`)); // eslint-disable-line no-await-in-loop
      expect(global.__navigation.navigate).toHaveBeenLastCalledWith(route);
    }
  });

  test('the name is changed in a window, and a reset needs a second «yes»', async () => {
    await page(ProfileScreen);
    await fireEvent.press(screen.getByTestId('edit-name'));
    await fireEvent.changeText(screen.getByTestId('name-input'), 'Нота');
    await fireEvent.press(screen.getByTestId('save-name'));
    expect(global.__store.changeNickname).toHaveBeenCalledWith('Нота');
    await fireEvent.press(screen.getByTestId('reset-progress'));
    await tap('Отмена');
    expect(global.__store.resetProgress).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('reset-progress'));
    await tap('Сбросить');
    expect(global.__store.resetProgress).toHaveBeenCalledTimes(1);
  });

  test('switches save the opposite value and instruments can be tried', async () => {
    await page(SettingsScreen);
    expect(screen.getByTestId('toggle-sound').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('toggle-sound'));
    expect(global.__store.changeSetting).toHaveBeenLastCalledWith('sound', false);
    await fireEvent.press(screen.getByTestId('toggle-motion'));
    expect(global.__store.changeSetting).toHaveBeenLastCalledWith('reducedAnimations', true);
    await fireEvent.press(screen.getByTestId('try-drums'));
    expect(global.__sound).toHaveBeenLastCalledWith('drums');
  });

  test('with the sound off the page says so and the instruments are locked', async () => {
    global.__store.settings = { sound: false, reducedAnimations: false, reminders: false };
    await page(SettingsScreen);
    expect(screen.getByText('Тсс… Репетируем в тишине.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('try-drums'));
    expect(global.__sound).not.toHaveBeenCalledWith('drums');
  });
});
