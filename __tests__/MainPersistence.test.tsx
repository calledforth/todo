import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import Main from '../src/Main';
import { seed } from '../src/logic/store';

const metrics = initialWindowMetrics ?? {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 40, left: 0, right: 0, bottom: 24 },
};

// Real timers here: the screen loads from AsyncStorage on mount.
describe('Main screen: persistence', () => {
  it('loads saved state from storage on launch and rolls it over', async () => {
    // Saved two days before the real current date, so a rollover must happen.
    const d = new Date();
    const old = seed(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 2, 9, 0));
    await AsyncStorage.setItem('todo:state:v1', JSON.stringify(old));
    await render(
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider initialMetrics={metrics}>
          <Main />
        </SafeAreaProvider>
      </GestureHandlerRootView>,
    );
    expect(await screen.findByText('On your mind')).toBeTruthy();
    // Saved state was from yesterday, so the done item is gone and Today is empty.
    expect(screen.queryByText('Gym')).toBeNull();
    expect(screen.getByLabelText('Move Reply to the client about the landing page to Today')).toBeTruthy();
  });
});

