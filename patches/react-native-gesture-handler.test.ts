import { readFileSync } from "node:fs";
import path from "node:path";

// Gesture Handler knows `mouseButton` on Android and the web only. The patch
// teaches the iOS long press, which HoverTouchable opens the card menus of a
// Mac or an iPad with on a right click.
//
// The patch is keyed to one version and silently stops applying to any other:
// right clicks then do nothing. After a bump, regenerate it with `bun patch
// react-native-gesture-handler`, or drop it if the iOS long press handles
// `mouseButton` by itself.

const root = path.join(
  __dirname,
  "../node_modules/react-native-gesture-handler",
);

it("keys the patch to the installed gesture handler", () => {
  const { version } = JSON.parse(
    readFileSync(path.join(root, "package.json"), "utf8"),
  );
  const patched = Object.keys(
    require("@/package.json").patchedDependencies,
  ).filter((key) => key.startsWith("react-native-gesture-handler@"));
  expect(patched).toEqual([`react-native-gesture-handler@${version}`]);
});

it("has the iOS long press read the mouse button", () => {
  const source = readFileSync(
    path.join(root, "apple/Handlers/RNLongPressHandler.m"),
    "utf8",
  );
  expect(source).toContain('config[@"mouseButton"]');
});
