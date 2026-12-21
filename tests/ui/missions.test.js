import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import MissionsScreen from '../../src/screens/MissionsScreen';
import MissionToast, { useHoldMissionToasts } from '../../src/components/MissionToast';
import { QuestClock } from '../../src/quests/useQuestClock';
import { buildPeriodQuests, describeQuest, QUEST_PERIOD_MS } from '../../src/quests/catalog';

const NOW = Date.UTC(2026, 11, 15, 12);
const HOUR = 3600000;
const CONTEXT = {
  canFeed: true, canRest: true, canPlay: true, canMoodGame: true, canCheckIn: true, membersLeft: 4, ownedItems: 1, canGetItem: true,
};

// A fresh set that started an hour ago.
function makeQuests() {
  const start = NOW - HOUR;
  let id = 0;
  return ['daily', 'weekly'].flatMap((type) => buildPeriodQuests(type, CONTEXT, 1, []).map((quest) => {
    id += 1;
    return describeQuest({
      id, quest_type: type, slot: quest.slot, code: quest.code, params: JSON.stringify(quest.params), seen: '[]',
      target: quest.target, progress: 0, status: 'active', reward_coins: quest.coins, reward_xp: quest.xp,
      starts_at: new Date(start).toISOString(), expires_at: new Date(start + QUEST_PERIOD_MS[type]).toISOString(), completed_at: null,
    });
  }));
}

const complete = (quest, hoursAgo) => ({
  ...quest, status: 'completed', progress: quest.target, completed_at: new Date(NOW - hoursAgo * HOUR).toISOString(),
});

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  global.__sound = jest.fn();
  global.__navigation = { navigate: jest.fn() };
  global.__store = {
    quests: makeQuests(), settings: { reducedAnimations: true }, missionToasts: [], toastsOnHold: false,
    dismissMissionToast: jest.fn(), holdMissionToasts: jest.fn(), refreshQuests: jest.fn(async () => {}),
  };
  jest.spyOn(console, 'error');
});

afterEach(() => {
  expect(console.error).not.toHaveBeenCalled();
  console.error.mockRestore();
  jest.useRealTimers();
});

test('shows 7 daily and 5 weekly missions with timers and no session buttons', async () => {
  await render(<MissionsScreen />);
  expect(screen.getAllByText(/^\d+\/\d+$/)).toHaveLength(12);
  expect(screen.getByText('Обновятся через 23 ч')).toBeTruthy();
  expect(screen.getByText('Обновятся через 6 д 23 ч')).toBeTruthy();
  expect(screen.getByText('0/100 монет')).toBeTruthy();
  expect(screen.getByText('0/120 монет')).toBeTruthy();
  expect(screen.queryByText(/сесси|фокус|подтверд/i)).toBeNull();
});

test('completed missions leave the main list, live in their tab for a day, then disappear', async () => {
  const { quests } = global.__store;
  quests[0] = complete(quests[0], 2);
  quests[8] = complete(quests[8], 25);
  await render(<MissionsScreen />);
  expect(screen.queryByTestId(`quest-${quests[0].id}`)).toBeNull();
  expect(screen.queryByTestId(`quest-${quests[8].id}`)).toBeNull();
  expect(screen.getByText('1 из 7')).toBeTruthy();
  expect(screen.getByText('1 из 5')).toBeTruthy();

  await fireEvent.press(screen.getByText('Выполненные · 1'));
  expect(screen.getByTestId(`quest-${quests[0].id}`)).toBeTruthy();
  expect(screen.queryByTestId(`quest-${quests[8].id}`)).toBeNull();
  expect(screen.getByText('Исчезнет через 22 ч')).toBeTruthy();
  expect(screen.queryByTestId('section-daily')).toBeNull();

  await act(async () => { jest.advanceTimersByTime(22 * HOUR + 10000); });
  expect(screen.getByText('Пока нет выполненных миссий')).toBeTruthy();
});

test('a mission card opens the screen where it is done', async () => {
  await render(<MissionsScreen />);
  const quest = global.__store.quests.find((item) => item.route === 'Arcade');
  await fireEvent.press(screen.getByTestId(`quest-${quest.id}`));
  expect(global.__navigation.navigate).toHaveBeenCalledWith('Arcade');
});

test('a finished set shows when the next one comes', async () => {
  global.__store.quests = global.__store.quests.map((quest) => (quest.quest_type === 'daily' ? complete(quest, 0.5) : quest));
  await render(<MissionsScreen />);
  expect(screen.getByText('Все ежедневные миссии выполнены!')).toBeTruthy();
  expect(screen.getByText('Новые появятся через 23 ч.')).toBeTruthy();
});

test('the quest clock keeps checking for a new set', async () => {
  await render(<QuestClock />);
  const before = global.__store.refreshQuests.mock.calls.length;
  await act(async () => { jest.advanceTimersByTime(10000); });
  expect(global.__store.refreshQuests.mock.calls.length).toBe(before + 1);
});

test('a pop-up shows the reward, plays a sound and hides itself', async () => {
  global.__store.missionToasts = [{ kind: 'quest', key: 'quest-1', icon: 'target', title: 'Сдай экзамен', type: 'daily', coins: 15, xp: 30 }];
  await render(<MissionToast />);
  expect(screen.getByText('МИССИЯ ВЫПОЛНЕНА')).toBeTruthy();
  expect(screen.getByText('+15 монет · +30 XP')).toBeTruthy();
  expect(global.__sound).toHaveBeenCalledWith('success');
  await act(async () => { jest.advanceTimersByTime(3600); });
  expect(global.__store.dismissMissionToast).toHaveBeenCalledTimes(1);
});

test('pop-ups wait while a full-screen modal is open', async () => {
  global.__store.toastsOnHold = true;
  global.__store.missionToasts = [{ kind: 'level', key: 'level-2', level: 2 }];
  function Holder() { useHoldMissionToasts(true); return null; }
  const view = await render(<><Holder /><MissionToast /></>);
  expect(screen.queryByTestId('mission-toast')).toBeNull();
  expect(global.__store.holdMissionToasts).toHaveBeenLastCalledWith(true);
  await view.unmount();
  expect(global.__store.holdMissionToasts).toHaveBeenLastCalledWith(false);
});
