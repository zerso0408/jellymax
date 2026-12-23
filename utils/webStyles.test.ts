import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { WEB_DOCUMENT_CSS } from "./webStyles";

// The styles reach into the router's own tabs by their class names, and one
// that is renamed there would leave ours without effect and without an error.
const routerCss = readFileSync(
  join(
    dirname(require.resolve("expo-router/package.json")),
    "assets/native-tabs.module.css",
  ),
  "utf8",
);

test.each([
  "nativeTabsContainer",
  "tabContent",
  "navigationMenuRoot",
  "navigationMenuTrigger",
])("the router's tabs still have %s", (name) => {
  expect(WEB_DOCUMENT_CSS).toContain(`[class*="${name}"]`);
  expect(routerCss).toContain(`.${name}`);
});

test("the router still marks a tab that is not open as inactive", () => {
  expect(routerCss).toContain('.tabContent[data-state="inactive"]');
});
