// Every page shares one look: the same header, and the rebuilt pages still work.
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AchievementsScreen from '../../src/screens/AchievementsScreen';
import ArcadeScreen from '../../src/screens/ArcadeScreen';
import ClubRoomScreen from '../../src/screens/ClubRoomScreen';
import InventoryScreen from '../../src/screens/InventoryScreen';
import LeaderboardScreen from '../../src/screens/LeaderboardScreen';
import MemberDetailsScreen from '../../src/screens/MemberDetailsScreen';
import MembersScreen from '../../src/screens/MembersScreen';
import MissionsScreen from '../../src/screens/MissionsScreen';
import MoodGamesScreen from '../../src/screens/MoodGamesScreen';
import ProfileScreen from '../../src/screens/ProfileScreen';
import SettingsScreen from '../../src/screens/SettingsScreen';
import ShopScreen from '../../src/screens/ShopScreen';
import { MEMBERS } from '../../src/utils/constants';
import * as ranking from '../../src/services/WorldLeaderboardService';

jest.mock('expo-notifications', () => ({}));
jest.mock('../../src/components/RoomAmbientEffects', () => () => null);
jest.mock('../../src/services/WorldLeaderboardService', () => ({
  isWorldLeaderboardConfigured: jest.fn(), isWorldLeaderboardJoined: jest.fn(), getWorldLeaderboard: jest.fn(), joinWorldLeaderboard: jest.fn(), leaveWorldLeaderboard: jest.fn(),
}));

const ME = { player_id: 'me', display_name: 'Саня', place: 4, reputation: 120 };
const TABLE = {
  me: ME, leaders: [{ player_id: 'a', display_name: 'Houkago', place: 1, reputation: 900 }, ME],
  badges: [{ badge_code: 'WORLD_CHAMPION', week_start: '2026-12-07' }],
};

beforeEach(() => {
  global.__sound = jest.fn();
  global.__navigation = { navigate: jest.fn(), goBack: jest.fn() };
  global.__store = {
    profile: { nickname: 'Саня', selected_member_id: 'yui', created_at: '2026-12-01T10:00:00.000Z' },
    club: { coins: 200, total_xp: 120, total_completed_quests: 4 },
    members: MEMBERS.map((member) => ({ id: member.id, is_unlocked: 1, bond_points: 0 })),
    care: [{ member_id: 'yui', hunger: 75, energy: 60, mood: 45 }],
    inventory: [], items: [], foodStock: [], quests: [], gacha: {}, arcadeSessions: [], arcadeRecords: {}, arcadeDifficulty: 'easy',
    achievements: [{ code: 'QUEST_5', title: 'Входим в ритм', description: 'Завершить 5 заданий.', icon: 'flag', unlockedAt: null }],
    settings: { sound: true, reducedAnimations: true, reminders: false }, busy: false, dailyCheckinClaimed: false,
    refreshCare: jest.fn(async () => {}), holdMissionToasts: jest.fn(), finishMoodGame: jest.fn(async () => ({ moodGain: 20, mood: 65 })),
  };
  ranking.isWorldLeaderboardConfigured.mockReturnValue(true);
  ranking.isWorldLeaderboardJoined.mockResolvedValue(false);
  ranking.getWorldLeaderboard.mockResolvedValue(TABLE);
  ranking.joinWorldLeaderboard.mockResolvedValue(TABLE);
  jest.spyOn(console, 'error');
});
afterEach(() => {
  expect(console.error).not.toHaveBeenCalled();
  console.error.mockRestore();
});

const open = async (Screen) => { await render(<Screen />); await act(async () => {}); };

test.each([
  ['Привет, Саня!', ClubRoomScreen, false], ['Миссии клуба', MissionsScreen, false], ['Музыкальная аркада', ArcadeScreen, false],
  ['Герои клуба', MembersScreen, false], ['Магазин клуба', ShopScreen, false], ['Мой клуб', ProfileScreen, false],
  ['Инвентарь', InventoryScreen, true], ['Достижения', AchievementsScreen, true], ['Мировой рейтинг', LeaderboardScreen, true],
  ['Настройки', SettingsScreen, true], ['Игры · Юи', MoodGamesScreen, true], ['Юи Хирасава', MemberDetailsScreen, true],
])('«%s» opens with the shared header', async (title, Screen, inner) => {
  await open(Screen);
  expect(screen.getByRole('header', { name: title })).toBeTruthy();
  expect(screen.getByText(/^LIGHT MUSIC CLUB \/ [A-Z]+$/)).toBeTruthy();
  if (!inner) { expect(screen.queryByTestId('page-back')).toBeNull(); return; }
  await fireEvent.press(screen.getByTestId('page-back'));
  expect(global.__navigation.goBack).toHaveBeenCalledTimes(1);
});

test('the club page keeps its shortcuts', async () => {
  await open(ClubRoomScreen);
  await fireEvent.press(screen.getByTestId('club-settings'));
  for (const name of ['Миссии', 'Аркада', 'Магазин']) await fireEvent.press(screen.getByRole('button', { name }));
  expect(global.__navigation.navigate.mock.calls.map(([route]) => route)).toEqual(['Settings', 'Missions', 'Arcade', 'Shop']);
});

test('an empty collection leads to the shop', async () => {
  await open(InventoryScreen);
  await fireEvent.press(screen.getByText('Открыть магазин'));
  expect(global.__navigation.navigate).toHaveBeenCalledWith('MainTabs', { screen: 'Shop' });
});

test('the ranking shows its set-up, the invitation and the table', async () => {
  ranking.isWorldLeaderboardConfigured.mockReturnValue(false);
  await open(LeaderboardScreen);
  expect(screen.getByText('Рейтинг ещё не подключён')).toBeTruthy();
  await screen.unmount();

  ranking.isWorldLeaderboardConfigured.mockReturnValue(true);
  await open(LeaderboardScreen);
  await fireEvent.press(screen.getByText('Подключиться'));
  await act(async () => {});
  expect(ranking.joinWorldLeaderboard).toHaveBeenCalledWith('Саня', 120);
  ['#4', 'Houkago', 'Чемпион мира', 'Неделя с 2026-12-07', 'Покинуть рейтинг'].forEach((text) => expect(screen.getAllByText(text).length).toBeGreaterThan(0));
  expect(screen.getByTestId('medal-1')).toBeTruthy();
});

test('a mood game is played to the end', async () => {
  await open(MoodGamesScreen);
  await fireEvent.press(screen.getByTestId('mood-quiz'));
  const answers = { 'На чём играет Юи?': 'Гитара', 'Какой инструмент у Мио?': 'Бас-гитара', 'Кто играет на барабанах?': 'Рицу', 'Кто играет на клавишных?': 'Цумуги', 'Какой инструмент у Адзусы?': 'Гитара', 'Кто играет на бас-гитаре?': 'Мио' };
  for (let round = 1; round <= 5; round += 1) {
    expect(screen.getByText(`Раунд ${round}/5`)).toBeTruthy();
    const question = Object.keys(answers).find((text) => screen.queryByText(text));
    await fireEvent.press(screen.getByText(answers[question]));
  }
  await act(async () => {});
  expect(global.__store.finishMoodGame).toHaveBeenCalledWith('yui', 'quiz', 5, 5);
  expect(screen.getByText('5/5')).toBeTruthy();
  expect(screen.getByText('Вернуться в клуб')).toBeTruthy();
});
