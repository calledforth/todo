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
