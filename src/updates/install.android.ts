import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import type { Release } from './release';

const APK_TYPE = 'application/vnd.android.package-archive';
/** Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the installer read our file. */
const GRANT_READ = 1;

/** This build can download and install its own updates. */
export const CAN_INSTALL = true;

const downloads = () => new Directory(Paths.cache, 'updates');

/** Saves the APK to the cache and returns a content:// address for the installer. */
export async function downloadApk(release: Release, onProgress: (fraction: number | null) => void): Promise<string> {
  const folder = downloads();
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const file = await File.downloadFileAsync(release.url, new File(folder, `todo-${release.version}-${release.build}.apk`), {
    onProgress: ({ bytesWritten, totalBytes }) => onProgress(totalBytes > 0 ? bytesWritten / totalBytes : null),
  });
  // A cut-off transfer can end cleanly; Android would only call the file corrupt.
  if (file.size !== release.size) {
    file.delete();
    throw new Error('The download is incomplete.');
  }
  return file.contentUri;
}

/** Hands the APK to Android's installer. Settles when that screen closes. */
export async function installApk(uri: string): Promise<void> {
  await startActivityAsync('android.intent.action.VIEW', { data: uri, type: APK_TYPE, flags: GRANT_READ });
}
