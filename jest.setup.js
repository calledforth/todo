// Jest setup for native modules that do not exist under Node.
require('react-native-gesture-handler/jestSetup');

// Gesture Handler tries to bind to the native UI runtime, which Jest does not have.
jest.mock('react-native-worklets', () => ({
  ...jest.requireActual('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
}));

// Keep test output readable: Reanimated warns about native-only features
// (keyboard tracking, scroll offset) that do not exist under Jest.
const { configureReanimatedLogger, ReanimatedLogLevel } = require('react-native-reanimated');
configureReanimatedLogger({ level: ReanimatedLogLevel.error, strict: false });
