const { withAndroidManifest } = require("expo/config-plugins");

/**
 * Changing the phone's font or display size used to recreate the activity while the app was open,
 * which crashed the router on the next screen. Let React Native handle those changes instead.
 */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const activity = c.modResults.manifest.application[0].activity.find((a) => a.$["android:name"] === ".MainActivity");
    const set = new Set(activity.$["android:configChanges"].split("|"));
    set.add("fontScale").add("density");
    activity.$["android:configChanges"] = [...set].join("|");
    return c;
  });
