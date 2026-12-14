# To Do

A minimal one-page to-do app for Android, built with Expo (SDK 58) and React Native.
Everything is stored on the phone (AsyncStorage). There is no account, sync or server.

## Develop

```
npm install
npx tsc --noEmit
npx jest
npx expo run:android
```

### Android preview from WSL

With a Linux JDK in `~/jdk` and Android SDK in `~/android-sdk`, run the
build in WSL. Use a Windows emulator with the Windows SDK's `adb.exe`.
For a quick UI check, start the emulator with Expo Go for SDK 58 installed,
then run the following in WSL (adjust the Windows SDK path as needed).

```bash
export JAVA_HOME="$HOME/jdk" ANDROID_HOME="$HOME/android-sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
adb_win="/mnt/c/Users/<username>/AppData/Local/Android/sdk/platform-tools/adb.exe"
"$adb_win" -P 5042 devices
"$adb_win" -P 5042 reverse tcp:8094 tcp:8094
npx expo start --localhost --port 8094
```

Open `exp://127.0.0.1:8094` in Expo Go. The separate ADB port avoids
conflicts with the Linux server. To build a standalone emulator APK with
the same environment, run `npx expo prebuild -p android --no-install` and
then `(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64)`.
This APK targets x86_64 emulators. Use the release workflow for phones.

## Release

Every push to `main` runs `.github/workflows/release.yml`. It type-checks, runs the
tests, builds an APK and publishes it as a GitHub Release named
`v<version>-<build>`. The build number is the workflow run number, so each release
installs over the one before it. Bump `version` in `app.json` when you want a new
version name.

The APK is signed with the standard React Native debug key that `expo prebuild`
adds to every project, so no secrets are needed and every release installs over
the one before. That key is public, which is fine for a personal app but means
this is not a Play Store build.
