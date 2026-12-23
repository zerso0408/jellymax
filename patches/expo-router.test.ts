import { readFileSync } from "node:fs";
import path from "node:path";

// The router keys its native tabs by the ones shown, so putting a tab in the
// bar mounts every page again. UIKit's and Android's bars need that. In the
// browser it froze the app for a second and loaded every page anew, each time
// a tab was switched on or off in the settings. The patch leaves the key alone
// there. Jest compiles for iOS, so this only holds that it is applied.
//
// The patch is keyed to one expo-router version and silently stops applying to
// any other, so after a bump the version spec fails first. Regenerate it with
// `bun patch expo-router`, or delete it if upstream keeps the web tabs mounted.

const root = path.dirname(require.resolve("expo-router/package.json"));

it("keys the patch to the installed expo-router", () => {
  const { version } = require("expo-router/package.json");
  const patched = Object.keys(
    require("@/package.json").patchedDependencies,
  ).filter((key) => key.startsWith("expo-router@"));
  expect(patched).toEqual([`expo-router@${version}`]);
});

it("keeps the web tabs mounted when one is shown or hidden", () => {
  const navigator = readFileSync(
    path.join(root, "build/native-tabs/NativeBottomTabsNavigator.js"),
    "utf8",
  );
  expect(navigator).toContain(
    "const tabConfigurationKey = process.env.EXPO_OS === 'web' ? 'web' :",
  );
  expect(navigator).toContain("key: tabConfigurationKey");
});
