import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import GachaRevealModal from '../../src/components/GachaRevealModal';

const NONE = { type: 'none', memberId: null, guaranteed: false };
const BACKGROUND = { type: 'item', itemId: 'autumn_room_bg', itemName: 'Осенний закат', assetKey: 'autumn_room_bg', category: 'backgrounds', price: 145 };
const FOOD = { type: 'food', foodId: 'cookies', foodName: 'Печенье', icon: 'cookie', quantity: 1 };
const RITSU = { type: 'character', memberId: 'ritsu', guaranteed: false };
const resultOf = (pulls, extra) => ({ pulls, pullsSinceCharacter: 3, duplicateCoins: 0, allCollected: false, ...extra });

let errors;
let sounds;
beforeEach(() => {
  jest.useFakeTimers();
  sounds = [];
  global.__sound = (name) => sounds.push(name);
  errors = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  expect(errors.mock.calls).toEqual([]);
  errors.mockRestore();
  jest.useRealTimers();
});

// Small steps: effects started by one timer must be able to set the next one.
async function advance(ms) {
  for (let left = ms; left > 0; left -= 250) await act(async () => { await jest.advanceTimersByTimeAsync(Math.min(250, left)); });
}
const title = () => screen.getByTestId('gacha-title').props.children;
async function open(props) {
  const onPull = props.onPull || jest.fn(async () => props.result);
  const onClose = jest.fn();
  await render(<GachaRevealModal visible count={1} coins={500} pityCount={2} onClose={onClose} {...props} onPull={onPull} />);
  return { onPull, onClose };
}

test('the prize list names room backgrounds with their chance', async () => {
  await open({ result: resultOf([NONE]) });
  expect(screen.getByText('Фон для комнаты')).toBeTruthy();
  expect(screen.getByText('3%')).toBeTruthy();
});

test('single pull: charge, reel with ticks, then the won background', async () => {
  const { onPull, onClose } = await open({ result: resultOf([BACKGROUND]) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  expect(title()).toBe('Ловим волну…');
  await advance(1000);
  expect(title()).toBe('Настраиваемся…');
  await advance(6500);
  expect(title()).toBe('Сигнал пойман!');
  expect(screen.getByText('Осенний закат')).toBeTruthy();
  expect(screen.getByText('ФОН ДЛЯ КОМНАТЫ')).toBeTruthy();
  expect(sounds.filter((name) => name === 'reel').length).toBeGreaterThan(8);
  expect(sounds[sounds.length - 1]).toBe('jackpot');
  expect(onPull).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId('gacha-continue'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('ten pulls: windows stop one by one, rare prizes get their moment, then the summary', async () => {
  const pulls = [NONE, FOOD, NONE, BACKGROUND, NONE, NONE, RITSU, FOOD, NONE, NONE];
  await open({ count: 10, result: resultOf(pulls) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(1000);
  expect(screen.getByTestId('radio-led').props.children).toBe('ПОЙМАНО 0/10');
  await advance(1700);
  expect(screen.getByTestId('radio-led').props.children).toBe('ПОЙМАНО 2/10');
  await advance(4000);
  expect(screen.queryByText('Рицу')).toBeNull(); // not given away in the window
  await advance(1000);
  expect(title()).toBe('Редкий сигнал!');
  expect(screen.getByText('Осенний закат')).toBeTruthy();
  await advance(3000);
  expect(screen.getByText('НОВАЯ УЧАСТНИЦА')).toBeTruthy();
  expect(screen.getByText('Рицу')).toBeTruthy();
  await advance(3000);
  expect(title()).toBe('Улов эфира');
  ['Участницы 1', 'Фоны 1', 'Еда 2', 'Помехи 6'].forEach((text) => expect(screen.getByText(text)).toBeTruthy());
});

test('skipping shows the same result and never pulls twice', async () => {
  const { onPull, onClose } = await open({ count: 10, result: resultOf([BACKGROUND, ...Array(9).fill(NONE)]) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  // The back button cannot close the window while the pull is being saved.
  await fireEvent(screen.root, 'requestClose');
  expect(onClose).not.toHaveBeenCalled();
  await advance(1000);
  await fireEvent.press(screen.getByTestId('gacha-skip'));
  expect(title()).toBe('Улов эфира');
  expect(screen.getByText('Фоны 1')).toBeTruthy();
  await advance(20000);
  expect(title()).toBe('Улов эфира');
  expect(onPull).toHaveBeenCalledTimes(1);
});

test('a short series after the last member has no repeat button', async () => {
  await open({ count: 10, result: resultOf([NONE, RITSU], { allCollected: true }) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(15000);
  expect(screen.getByText('Весь состав клуба собран!')).toBeTruthy();
  expect(screen.queryByText(/Крутить ещё/)).toBeNull();
});

test('reduced animations go straight to the result', async () => {
  await open({ result: resultOf([FOOD]), reduceMotion: true });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(10);
  expect(screen.getByText('Печенье')).toBeTruthy();
});

// Opacity of the coloured flash that covers a window when it stops.
const flashes = () => Array.from({ length: 10 }, (_, index) => {
  const layers = screen.getByTestId(`slot-${index}`).children;
  return StyleSheet.flatten(layers[layers.length - 1].props.style).opacity;
});

test('ten pulls with reduced animations: the windows are open and never covered by the flash', async () => {
  await open({ count: 10, result: resultOf([RITSU, BACKGROUND, ...Array(8).fill(FOOD)]), reduceMotion: true });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(10);
  expect(title()).toBe('Улов эфира');
  expect(screen.getByText('Рицу')).toBeTruthy();
  expect(flashes()).toEqual(Array(10).fill(0));
});

test('a flash that never got to run leaves the windows visible', async () => {
  await open({ count: 10, result: resultOf(Array(10).fill(FOOD)) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(1000);
  await fireEvent.press(screen.getByTestId('gacha-skip'));
  await advance(1000);
  expect(flashes()).toEqual(Array(10).fill(0));
});

test('a failed pull shows the reason', async () => {
  const onPull = jest.fn(async () => { throw new Error('Не хватает 10 монет для крутки.'); });
  await open({ onPull });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(1000);
  expect(title()).toBe('Сигнал прервался');
  expect(screen.getByText('Не хватает 10 монет для крутки.')).toBeTruthy();
});

test('not enough coins: the button is disabled', async () => {
  const { onPull } = await open({ coins: 40, count: 10, result: resultOf([NONE]) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  expect(onPull).not.toHaveBeenCalled();
});

test('closing the window in the middle of a spin leaves no timers behind', async () => {
  await open({ result: resultOf([NONE]) });
  await fireEvent.press(screen.getByTestId('gacha-start'));
  await advance(2000);
  await act(async () => { screen.unmount(); });
  const before = sounds.length;
  await advance(10000);
  expect(sounds).toHaveLength(before);
});
