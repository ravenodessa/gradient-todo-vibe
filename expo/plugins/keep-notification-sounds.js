const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");

/**
 * Keeps the notification sounds in Android release builds.
 *
 * A notification sound is only ever looked up by name, so a build that strips unused resources would replace it with
 * an empty file and the reminder would arrive silent. Listed after expo-notifications, whose `sounds` it reads.
 */
module.exports = function withKeptNotificationSounds(config) {
  return withDangerousMod(config, [
    "android",
    (config) => {
      const entry = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === "expo-notifications");
      const names = ((entry && entry[1] && entry[1].sounds) || []).map((file) => `@raw/${path.parse(file).name}`);
      if (names.length) {
        const dir = path.join(config.modRequest.platformProjectRoot, "app", "src", "main", "res", "raw");
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(
          path.join(dir, "keep.xml"),
          `<?xml version="1.0" encoding="utf-8"?>\n<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="${names.join(",")}" />\n`,
        );
      }
      return config;
    },
  ]);
};
