// Adds the build number to app.json's settings. The release workflow passes
// TODO_BUILD_NUMBER, so every release can update the one before it.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    versionCode: Number(process.env.TODO_BUILD_NUMBER || 1),
  },
});
