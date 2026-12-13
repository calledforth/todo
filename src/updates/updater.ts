import Constants from 'expo-constants';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { CAN_INSTALL, downloadApk, installApk } from './install';
import { isNewer, LATEST_RELEASE_URL, parseRelease, RELEASES_PAGE, type Release } from './release';

export type UpdateState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'current' }
  | { kind: 'check_failed' }
  | { kind: 'available'; release: Release }
  /** `percent` is null while the size is unknown. */
  | { kind: 'downloading'; release: Release; percent: number | null }
  /** Handed to Android's installer; a tap opens it again. */
  | { kind: 'ready'; release: Release; apk: string }
  | { kind: 'download_failed'; release: Release };

/** What the updater needs from the phone, so its rules run in tests too. */
export type UpdaterPorts = {
  currentBuild: number;
  fetchLatest: () => Promise<unknown>;
  canInstall: boolean;
  download: (release: Release, onProgress: (fraction: number | null) => void) => Promise<string>;
  install: (apk: string) => Promise<void>;
  openPage: () => void;
  now: () => number;
};

export type Updater = {
  getState: () => UpdateState;
  subscribe: (listener: () => void) => () => void;
  /** Asks GitHub, unless it was asked within `maxAgeMs`. */
  check: (maxAgeMs?: number) => Promise<void>;
  /** The menu row's tap: check, download, install, or retry, by state. */
  act: () => Promise<void>;
};

export function createUpdater(ports: UpdaterPorts): Updater {
  let state: UpdateState = { kind: 'idle' };
  let checkedAt: number | null = null;
  let checking = false;
  const listeners = new Set<() => void>();
  const set = (next: UpdateState) => {
    state = next;
    listeners.forEach(l => l());
  };
  const busy = () => state.kind === 'downloading' || state.kind === 'ready';

  const check = async (maxAgeMs = 0) => {
    if (checking || busy()) return;
    if (maxAgeMs > 0 && checkedAt !== null && ports.now() - checkedAt < maxAgeMs) return;
    checking = true;
    // A background check leaves the row as it is until it knows more.
    if (maxAgeMs === 0) set({ kind: 'checking' });
    try {
      const release = parseRelease(await ports.fetchLatest());
      checkedAt = ports.now();
      if (busy()) return;
      if (release && isNewer(release, ports.currentBuild)) set({ kind: 'available', release });
      else set({ kind: 'current' });
    } catch {
      if (maxAgeMs === 0) set({ kind: 'check_failed' });
    } finally {
      checking = false;
    }
  };

  const install = async (release: Release) => {
    if (!ports.canInstall) {
      ports.openPage();
      return;
    }
    set({ kind: 'downloading', release, percent: 0 });
    let apk: string;
    try {
      apk = await ports.download(release, f => {
        const percent = f === null ? null : Math.max(0, Math.min(100, Math.round(f * 100)));
        if (state.kind === 'downloading' && state.percent !== percent) set({ kind: 'downloading', release, percent });
      });
    } catch {
      set({ kind: 'download_failed', release });
      return;
    }
    set({ kind: 'ready', release, apk });
    try {
      await ports.install(apk);
    } catch {
      // The installer did not open; the row offers it again.
    }
  };

  const act = async () => {
    switch (state.kind) {
      case 'available':
      case 'download_failed':
        return install(state.release);
      case 'ready':
        try {
          await ports.install(state.apk);
        } catch {
          // ignore: the row stays as it is
        }
        return;
      case 'checking':
      case 'downloading':
        return;
      default:
        return check();
    }
  };

  return {
    getState: () => state,
    subscribe: l => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    check,
    act,
  };
}

const FETCH_TIMEOUT_MS = 15_000;

async function fetchLatest(): Promise<unknown> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(LATEST_RELEASE_URL, {
      headers: { accept: 'application/vnd.github+json' },
      signal: abort.signal,
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}.`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** This app's version and build, as the release workflow stamped them. */
export const CURRENT_VERSION = Constants.expoConfig?.version ?? '1.0.0';
export const CURRENT_BUILD = Number(Constants.expoConfig?.android?.versionCode ?? 0);

let shared: Updater | null = null;
function updater(): Updater {
  shared ??= createUpdater({
    currentBuild: CURRENT_BUILD,
    fetchLatest,
    canInstall: CAN_INSTALL,
    download: downloadApk,
    install: installApk,
    openPage: () => {
      Linking.openURL(RELEASES_PAGE).catch(() => {});
    },
    now: Date.now,
  });
  return shared;
}

/** Checks quietly at most this often on launch and on return to the app. */
const BACKGROUND_CHECK_MS = 30 * 60_000;

/**
 * The updater's state and its actions. `auto` checks in the background on
 * launch and whenever the app comes back to the foreground (Android only:
 * that is where the releases install).
 */
export function useUpdater(auto: boolean) {
  const u = updater();
  const state = useSyncExternalStore(u.subscribe, u.getState, u.getState);
  useEffect(() => {
    if (!auto || Platform.OS !== 'android') return;
    u.check(BACKGROUND_CHECK_MS);
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') u.check(BACKGROUND_CHECK_MS);
    });
    return () => sub.remove();
  }, [auto, u]);
  return { state, check: u.check, act: u.act };
}

/** The menu row for a state: what it says, and whether it calls for attention. */
export function updateRow(state: UpdateState): { label: string; sub: string; attention: boolean } {
  const here = CURRENT_BUILD > 0 ? `Version ${CURRENT_VERSION} (${CURRENT_BUILD})` : `Version ${CURRENT_VERSION}`;
  switch (state.kind) {
    case 'idle':
      return { label: 'Check for updates', sub: here, attention: false };
    case 'checking':
      return { label: 'Checking for updates…', sub: here, attention: false };
    case 'current':
      return { label: 'Up to date', sub: here, attention: false };
    case 'check_failed':
      return { label: 'Couldn’t check for updates', sub: 'Tap to try again', attention: false };
    case 'available':
      return {
        label: `Update to ${state.release.version} (${state.release.build})`,
        sub: CAN_INSTALL ? 'Tap to download and install' : 'Tap to open the release',
        attention: true,
      };
    case 'downloading':
      return {
        label: 'Downloading update…',
        sub: state.percent === null ? `${state.release.version} (${state.release.build})` : `${state.percent}%`,
        attention: true,
      };
    case 'ready':
      return { label: 'Install update', sub: 'Tap if the installer didn’t open', attention: true };
    case 'download_failed':
      return { label: 'Download failed', sub: 'Tap to try again', attention: true };
  }
}
