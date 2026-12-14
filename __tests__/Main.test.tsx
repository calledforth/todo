import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import Main from '../src/Main';
import { seed } from '../src/logic/store';

const NOW = new Date(2026, 11, 13, 9, 30); // Sunday morning

const metrics = initialWindowMetrics ?? {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 40, left: 0, right: 0, bottom: 24 },
};

async function setup(state = seed(NOW)) {
  return await render(
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={metrics}>
        <Main initialState={state} now={NOW} />
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Main screen', () => {
  it('renders greeting, subtitle, both sections and the sample items', async () => {
    await setup();
    expect(screen.getByLabelText('Morning, Cle.')).toBeTruthy();
    expect(screen.getByText('Good progress. Keep going.')).toBeTruthy();
    expect(screen.getByText('On your mind')).toBeTruthy();
    for (const t of [
      'Reply to the client about the landing page',
      'Write onboarding copy',
      'Gym',
      'Renew domain',
      'Read up on view transitions',
      'Book a haircut',
      'Sketch the app icon',
      'Back up the laptop',
    ]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    // Renew domain is due in 4 days (Thursday).
    expect(screen.getByText('Thu')).toBeTruthy();
    // No inline add row.
    expect(screen.queryByPlaceholderText('Add another')).toBeNull();
  });

  it('completes an item after the done moment and keeps the subtitle steady', async () => {
    await setup();
    await fireEvent.press(screen.getByLabelText('Complete Write onboarding copy'));
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(screen.getByText('Good progress. Keep going.')).toBeTruthy();
    expect(screen.getByLabelText('Reopen Write onboarding copy')).toBeTruthy();
  });

  it('moves an item from On your mind to Today with the up arrow', async () => {
    await setup();
    await fireEvent.press(screen.getByLabelText('Move Book a haircut to Today'));
    expect(screen.queryByLabelText('Move Book a haircut to Today')).toBeNull();
    expect(screen.getByText('Book a haircut')).toBeTruthy();
  });

  it('adds a to-do with a detected date through the add bar', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('fab'));
    const input = screen.getByTestId('add-input');
    await fireEvent.changeText(input, 'Send invoice by friday');
    // Date chip shows the long date; Today toggle is on by default.
    expect(screen.getByText('Friday')).toBeTruthy();
    expect(screen.getByTestId('today-toggle').props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(screen.getByTestId('send'));
    expect(screen.getByText('Send invoice')).toBeTruthy();
    expect(screen.getByText('Fri')).toBeTruthy();
    // The bar stays open and is cleared for the next item.
    expect(screen.getByTestId('add-input').props.value).toBe('');
  });

  it('keeps line breaks when adding, detecting a date and editing', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('fab'));
    const input = screen.getByTestId('add-input');
    expect(input.props.multiline).toBe(true);
    expect(input.props.submitBehavior).toBe('newline');
    const text = 'Agenda\n\nReview notes';
    await fireEvent.changeText(input, text + ' tomorrow');
    await fireEvent.press(screen.getByTestId('send'));
    await fireEvent.press(screen.getByTestId('scrim'));
    await fireEvent.press(screen.getByText('Agenda Review notes'));
    expect(screen.getByTestId('add-input').props.value).toBe(text);
    await fireEvent.changeText(screen.getByTestId('add-input'), text + '\nDiscuss');
    await fireEvent.press(screen.getByTestId('send'));
    await fireEvent.press(screen.getByText('Agenda Review notes Discuss'));
    expect(screen.getByTestId('add-input').props.value).toBe(text + '\nDiscuss');
  });

  it('adds to On your mind when the Today toggle is off, and dates can be dropped', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('fab'));
    const input = screen.getByTestId('add-input');
    await fireEvent.changeText(input, 'Call the bank tomorrow');
    await fireEvent.press(screen.getByTestId('today-toggle'));
    await fireEvent.press(screen.getByTestId('due-chip'));
    expect(screen.queryByTestId('due-chip')).toBeNull();
    await fireEvent.press(screen.getByTestId('send'));
    // Date dropped, so the phrase stays in the text.
    expect(screen.getByText('Call the bank tomorrow')).toBeTruthy();
    expect(screen.getByLabelText('Move Call the bank tomorrow to Today')).toBeTruthy();
  });

  it('picks a date from the 14 day strip', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('fab'));
    await fireEvent.press(screen.getByTestId('cal-button'));
    expect(screen.getByTestId('date-strip')).toBeTruthy();
    expect(screen.getByTestId('day-2026-12-26')).toBeTruthy();
    expect(screen.queryByTestId('day-2026-12-27')).toBeNull();
    await fireEvent.press(screen.getByTestId('day-2026-12-20'));
    expect(screen.getByText('Sun, Dec 20')).toBeTruthy();
  });

  it('opens a row in the add sheet and saves the edit', async () => {
    await setup();
    await fireEvent.press(screen.getByText('Write onboarding copy'));
    expect(screen.queryByTestId('edit-input')).toBeNull();
    const input = screen.getByTestId('add-input');
    expect(input.props.value).toBe('Write onboarding copy');
    expect(input.props.placeholder).toBe('Edit to-do');
    expect(screen.getByLabelText('Save')).toBeTruthy();
    await fireEvent.changeText(input, 'Write onboarding copy tomorrow');
    await fireEvent.press(screen.getByTestId('send'));
    expect(screen.getByText('Write onboarding copy')).toBeTruthy();
    expect(screen.getByText('Tomorrow')).toBeTruthy();
  });

  it('moves an edited row to On your mind when Today is switched off', async () => {
    await setup();
    await fireEvent.press(screen.getByText('Write onboarding copy'));
    await fireEvent.press(screen.getByTestId('today-toggle'));
    await fireEvent.press(screen.getByTestId('send'));
    expect(screen.getByLabelText('Move Write onboarding copy to Today')).toBeTruthy();
  });

  it('starts a new to-do after an edit, not the edited text', async () => {
    await setup();
    await fireEvent.press(screen.getByText('Write onboarding copy'));
    await fireEvent.press(screen.getByTestId('scrim'));
    await fireEvent.press(screen.getByTestId('fab'));
    expect(screen.getByTestId('add-input').props.value).toBe('');
    expect(screen.getByTestId('add-input').props.placeholder).toBe('Add a to-do');
  });

  it('has no sample or next-day items in the menu', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('menu-button'));
    expect(screen.queryByTestId('menu-next-day')).toBeNull();
    expect(screen.queryByTestId('menu-reset')).toBeNull();
  });

  it('toggles dark mode from the menu', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('menu-button'));
    expect(screen.getByText('Dark mode')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('menu-mode'));
    await fireEvent.press(screen.getByTestId('menu-button'));
    expect(screen.getByText('Light mode')).toBeTruthy();
  });

  it('shows a picture in Today when it is empty', async () => {
    const s = seed(NOW);
    await setup({ ...s, items: [] });
    expect(screen.getByTestId('empty-today-clear')).toBeTruthy();
    expect(screen.getByText('Things for later land here.')).toBeTruthy();
  });

  it('points at On your mind when only Today is empty', async () => {
    const s = seed(NOW);
    await setup({ ...s, items: s.items.filter(i => !i.today) });
    expect(screen.getByTestId('empty-today-pick')).toBeTruthy();
    expect(screen.queryByTestId('empty-today-clear')).toBeNull();
  });

  it('has an update row in the menu', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('menu-button'));
    expect(screen.getByText('Check for updates')).toBeTruthy();
  });
});
