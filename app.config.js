// Adds the build number to app.json's settings. The release workflow passes
// TODO_BUILD_NUMBER, so every release can update the one before it.
// REQUEST_INSTALL_PACKAGES lets the menu's "Update" hand a downloaded release
// APK to Android's installer (this app is never on the Play Store).
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    versionCode: Number(process.env.TODO_BUILD_NUMBER || 1),
    permissions: [...(config.android?.permissions ?? []), 'android.permission.REQUEST_INSTALL_PACKAGES'],
  },
});
