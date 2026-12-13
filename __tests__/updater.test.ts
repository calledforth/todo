import { isNewer, parseRelease } from '../src/updates/release';
import { createUpdater, type UpdaterPorts } from '../src/updates/updater';

const apk = { name: 'todo-1.0.0-7.apk', browser_download_url: 'https://github.com/x/todo-1.0.0-7.apk', size: 1234 };
const latest = { tag_name: 'v1.0.0-7', assets: [{ name: 'notes.txt', browser_download_url: 'https://x', size: 3 }, apk] };

describe('parseRelease', () => {
  it('reads the version, build and APK from a release', () => {
    expect(parseRelease(latest)).toEqual({ version: '1.0.0', build: 7, url: apk.browser_download_url, size: 1234 });
  });

  it('rejects anything that is not one of our releases', () => {
    expect(parseRelease(null)).toBeNull();
    expect(parseRelease({ tag_name: 'nightly', assets: [apk] })).toBeNull();
    expect(parseRelease({ tag_name: 'v1.0.0-7', assets: [] })).toBeNull();
    expect(parseRelease({ tag_name: 'v1.0.0-7', assets: [{ ...apk, browser_download_url: 'http://insecure' }] })).toBeNull();
    expect(parseRelease({ tag_name: 'v1.0.0-7', assets: [{ ...apk, size: 0 }] })).toBeNull();
  });

  it('compares build numbers only', () => {
    const r = parseRelease(latest)!;
    expect(isNewer(r, 6)).toBe(true);
    expect(isNewer(r, 7)).toBe(false);
    expect(isNewer(r, 8)).toBe(false);
  });
});

function ports(over: Partial<UpdaterPorts> = {}): UpdaterPorts {
  return {
    currentBuild: 5,
    fetchLatest: jest.fn(async () => latest),
    canInstall: true,
    download: jest.fn(async (_r, onProgress) => {
      onProgress(0.5);
      return 'content://apk';
    }),
    install: jest.fn(async () => {}),
    openPage: jest.fn(),
    now: () => 1_000_000,
    ...over,
  };
}

describe('updater', () => {
  it('finds a newer release, downloads it and hands it to the installer', async () => {
    const p = ports();
    const u = createUpdater(p);
    await u.act();
    expect(u.getState()).toMatchObject({ kind: 'available', release: { build: 7 } });
    await u.act();
    expect(p.download).toHaveBeenCalled();
    expect(p.install).toHaveBeenCalledWith('content://apk');
    expect(u.getState()).toMatchObject({ kind: 'ready', apk: 'content://apk' });
  });

  it('says up to date when the latest release is this build', async () => {
    const u = createUpdater(ports({ currentBuild: 7 }));
    await u.check();
    expect(u.getState().kind).toBe('current');
  });

  it('shows a failed check only when it was asked for', async () => {
    const u = createUpdater(ports({ fetchLatest: async () => Promise.reject(new Error('offline')) }));
    await u.check(60_000);
    expect(u.getState().kind).toBe('idle');
    await u.check();
    expect(u.getState().kind).toBe('check_failed');
  });

  it('does not ask again within the background interval', async () => {
    const p = ports();
    const u = createUpdater(p);
    await u.check(60_000);
    await u.check(60_000);
    expect(p.fetchLatest).toHaveBeenCalledTimes(1);
  });

  it('offers a retry when the download fails', async () => {
    const u = createUpdater(ports({ download: async () => Promise.reject(new Error('cut off')) }));
    await u.check();
    await u.act();
    expect(u.getState().kind).toBe('download_failed');
  });

  it('opens the release page where it cannot install', async () => {
    const p = ports({ canInstall: false });
    const u = createUpdater(p);
    await u.check();
    await u.act();
    expect(p.openPage).toHaveBeenCalled();
    expect(p.download).not.toHaveBeenCalled();
  });
});
