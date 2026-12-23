import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Metro swaps these packages for the files beside this spec in the web build
 * (metro.config.js, WEB_STAND_INS). Nothing type checks the swap: an export the
 * app starts using, missing here, is undefined in the browser only. This spec
 * reads what the app takes from each package and holds the stand-in to it.
 */
const STAND_INS = {
  "react-native-track-player": "./react-native-track-player",
  "expo-notifications": "./expo-notifications",
  "expo-secure-store": "./expo-secure-store",
  "@gorhom/bottom-sheet": "./bottom-sheet",
} as const;

const ROOT = join(__dirname, "..", "..");
const SOURCE_DIRS = [
  "app",
  "components",
  "hooks",
  "providers",
  "utils",
  "services",
];

const sourceFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (!/\.tsx?$/.test(entry.name)) return [];
    if (/\.(test|perf-test)\.tsx?$/.test(entry.name)) return [];
    return [path];
  });

const FILES = [...SOURCE_DIRS.flatMap(sourceFiles), "index.ts"].map((path) => ({
  path,
  source: readFileSync(join(ROOT, path), "utf8"),
}));

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

/** The value names the app takes from `pkg`: named imports, defaults and namespace members. */
const usedNames = (pkg: string) => {
  const names = new Set<string>();
  const from = `from\\s+"${escapeRegExp(pkg)}"`;
  for (const { source } of FILES) {
    for (const match of source.matchAll(
      new RegExp(`import\\s+(?!type\\b)([^;"]*?)\\s*${from}`, "g"),
    )) {
      const clause = match[1];
      const named = clause.match(/\{([\s\S]*)\}/)?.[1] ?? "";
      for (const part of named.split(",")) {
        const name = part.trim();
        if (!name || name.startsWith("type ")) continue;
        names.add(name.split(/\s+as\s+/)[0].trim());
      }
      const head = clause.replace(/\{[\s\S]*\}/, "").replace(/,\s*$/, "");
      const namespace = head.match(/\*\s+as\s+(\w+)/)?.[1];
      if (namespace) {
        for (const member of source.matchAll(
          new RegExp(`\\b${namespace}\\.(\\w+)`, "g"),
        )) {
          names.add(member[1]);
        }
      } else if (head.trim()) {
        names.add("default");
      }
    }
  }
  return [...names].sort();
};

/** Methods called on the default export, `TrackPlayer.play()` and the like. */
const defaultMembers = (pkg: string) => {
  const members = new Set<string>();
  for (const { source } of FILES) {
    const local = source.match(
      new RegExp(
        `import\\s+(\\w+)\\s*(?:,|\\s+from)[^;"]*?"${escapeRegExp(pkg)}"`,
      ),
    )?.[1];
    if (!local) continue;
    for (const member of source.matchAll(
      new RegExp(`\\b${local}\\.(\\w+)`, "g"),
    )) {
      members.add(member[1]);
    }
  }
  return [...members].sort();
};

describe("web stand-ins", () => {
  for (const [pkg, path] of Object.entries(STAND_INS)) {
    it(`export everything the app takes from ${pkg}`, () => {
      const standIn = jest.requireActual(path);
      const used = usedNames(pkg);
      // The scan must see the imports, or it proves nothing.
      expect(used.length).toBeGreaterThan(0);
      expect(used.filter((name) => !(name in standIn))).toEqual([]);
    });

    it(`give ${pkg}'s default export every method the app calls`, () => {
      const standIn = jest.requireActual(path);
      const missing = defaultMembers(pkg).filter(
        (name) => !(name in (standIn.default ?? {})),
      );
      expect(missing).toEqual([]);
    });
  }
});
