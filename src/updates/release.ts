// The newest APK on GitHub Releases, read from the public releases API.
// Pure, so the rules can be tested without a phone.

export const LATEST_RELEASE_URL = 'https://api.github.com/repos/calledforth/todo/releases/latest';
export const RELEASES_PAGE = 'https://github.com/calledforth/todo/releases/latest';

export type Release = {
  /** What a person reads, `1.0.0`. */
  version: string;
  /** Android's versionCode (the workflow's run number); the one number compared. */
  build: number;
  /** The APK's download address. */
  url: string;
  /** The APK's size in bytes, to spot a cut-off download. */
  size: number;
};

/**
 * The release in the API's answer, or null when it is not one of ours.
 * The workflow tags each release `v<version>-<build>` and attaches one APK.
 */
export function parseRelease(raw: unknown): Release | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { tag_name?: unknown; assets?: unknown };
  if (typeof r.tag_name !== 'string') return null;
  const m = /^v(\d+(?:\.\d+)*)-(\d+)$/.exec(r.tag_name);
  if (!m) return null;
  if (!Array.isArray(r.assets)) return null;
  const apk = r.assets.find(
    (a: unknown): a is { name: string; browser_download_url: string; size: number } =>
      !!a &&
      typeof a === 'object' &&
      typeof (a as { name?: unknown }).name === 'string' &&
      (a as { name: string }).name.endsWith('.apk') &&
      typeof (a as { browser_download_url?: unknown }).browser_download_url === 'string' &&
      (a as { browser_download_url: string }).browser_download_url.startsWith('https://') &&
      typeof (a as { size?: unknown }).size === 'number' &&
      (a as { size: number }).size > 0,
  );
  if (!apk) return null;
  return { version: m[1], build: Number(m[2]), url: apk.browser_download_url, size: apk.size };
}

/** True when `release` would update an app built as `currentBuild`. */
export function isNewer(release: Release, currentBuild: number): boolean {
  return release.build > currentBuild;
}
