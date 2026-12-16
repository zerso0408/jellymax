import { readFileSync } from "node:fs";
import { join } from "node:path";
import accentPalette from "./accentPalette.json";
import { Accent, Colors } from "./Colors";

// The accent lives in accentPalette.json, which Colors.ts and Tailwind's
// `accent-*` classes both read. Native code cannot read it, so it keeps
// copies; these specs fail when one of them is left behind by a change of
// accent, and name the file to edit.

const ROOT = join(__dirname, "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const channels = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

const [r, g, b] = channels(accentPalette["600"]);

describe("accent palette", () => {
  test("holds a full scale of hex colors", () => {
    expect(Object.keys(accentPalette)).toEqual([
      "50",
      "100",
      "200",
      "300",
      "400",
      "500",
      "600",
      "700",
      "800",
      "900",
      "950",
    ]);
    for (const color of Object.values(accentPalette)) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  test("is what Colors gives the app", () => {
    expect(Accent).toBe(accentPalette);
    expect(Colors.primary).toBe(accentPalette["600"]);
    expect(Colors.primaryLight).toBe(accentPalette["400"]);
    expect(Colors.primaryRGB).toBe(`rgb(${r} ${g} ${b})`);
  });

  test("is what Tailwind's accent classes use", () => {
    const tailwind = require("../tailwind.config.js");
    expect(tailwind.theme.extend.colors.accent).toEqual(accentPalette);
  });

  const swift255 = `Color(red: ${r} / 255, green: ${g} / 255, blue: ${b} / 255)`;

  test.each([
    ["modules/mpv-player/ios/NativePlayer/Views/CastGlyph.swift", swift255],
    [
      "modules/mpv-player/ios/NativePlayer/Views/SyncPlayQueueView.swift",
      swift255,
    ],
    [
      "modules/mpv-player/android/src/main/java/expo/modules/mpvplayer/nativeplayer/ui/PlayerTheme.kt",
      `Color(0xFF${accentPalette["600"].slice(1).toUpperCase()})`,
    ],
    [
      "targets/StreamyfinDownloadActivity/DownloadActivityWidget.swift",
      `Color(red: ${(r / 255).toFixed(3)}, green: ${(g / 255).toFixed(3)}, blue: ${(b / 255).toFixed(3)})`,
    ],
  ])("%s carries the accent", (path, expected) => {
    expect(read(path)).toContain(expected);
  });
});
