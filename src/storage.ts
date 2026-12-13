import AsyncStorage from '@react-native-async-storage/async-storage';
import { revive, type State } from './logic/store';
import type { Mode } from './theme';

const KEY = 'todo:state:v1';
const MODE_KEY = 'todo:mode';

export async function loadState(): Promise<State | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? revive(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export async function saveState(s: State): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage failures are not fatal; the next change will try again.
  }
}

export async function loadMode(): Promise<Mode | null> {
  try {
    const m = await AsyncStorage.getItem(MODE_KEY);
    return m === 'dark' || m === 'light' ? m : null;
  } catch {
    return null;
  }
}

export async function saveMode(m: Mode): Promise<void> {
  try {
    await AsyncStorage.setItem(MODE_KEY, m);
  } catch {
    // ignore
  }
}
