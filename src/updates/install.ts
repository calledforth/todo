import type { Release } from './release';

// Only the Android APK installs its own updates. Elsewhere the menu opens the
// release page instead.

export const CAN_INSTALL = false;

export async function downloadApk(_release: Release, _onProgress: (fraction: number | null) => void): Promise<string> {
  throw new Error('Updates install on Android only.');
}

export async function installApk(_uri: string): Promise<void> {
  throw new Error('Updates install on Android only.');
}
