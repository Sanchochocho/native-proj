// Shared mocks for screen tests (jest-expo preset).
global.__sounds = [];
global.__focused = true;
global.__store = null;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('expo-audio', () => ({
  useAudioPlayer: () => ({ seekTo: () => {}, play: () => {} }),
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => global.__navigation,
  useIsFocused: () => global.__focused,
  useRoute: () => ({ params: {} }),
  useFocusEffect: () => {},
}));

jest.mock('../../src/components/PixelCharacter', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function PixelCharacterMock() { return React.createElement(View, { testID: 'pixel-character' }); };
});

jest.mock('../../src/store/gameStore', () => ({
  useGameStore: (selector) => selector(global.__store),
}));

jest.mock('../../src/components/ui', () => {
  const actual = jest.requireActual('../../src/components/ui');
  return { ...actual, useUiSound: () => global.__sound };
});
