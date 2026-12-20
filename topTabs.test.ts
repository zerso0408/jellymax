import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// Expo Router's top tabs (expo-router/js-top-tabs, 58) render a lazy tab
// that never opened as a placeholder route. The first press on one swapped the
// placeholder for the real route and the pager landed a page further: Albums
// opened Artists, an audiobook library's Books opened Authors, once per visit.
// Mounting every tab at once (`lazy: false`) avoids the placeholders.

const layoutsWithTopTabs = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return layoutsWithTopTabs(full);
    if (name !== "_layout.tsx") return [];
    return readFileSync(full, "utf8").includes("expo-router/js-top-tabs")
      ? [full]
      : [];
  });

const layouts = layoutsWithTopTabs(path.join(__dirname, "app"));

test("finds the layouts with top tabs", () => {
  expect(layouts.length).toBeGreaterThanOrEqual(3);
});

test.each(layouts.map((file) => [path.relative(__dirname, file), file]))(
  "%s mounts its tabs at once",
  (_, file) => {
    const source = readFileSync(file, "utf8");
    expect(source).toMatch(/lazy: false/);
    expect(source).not.toMatch(/lazy: true/);
  },
);
