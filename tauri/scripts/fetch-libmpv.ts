/**
 * Puts the native mpv libraries into src-tauri/lib, checked against their
 * published SHA-256 sums (the plugin's own `setup-lib` takes whatever is
 * newest and checks nothing).
 *
 * - libmpv-wrapper, the plugin's C shim: pinned to WRAPPER_TAG.
 * - libmpv-2.dll (Windows only): zhongfly's mpv-winbuild, which keeps about a
 *   month of daily releases, so a pin goes stale. MPV_RELEASE names one
 *   (`2026-12-20-ec87451370`); by default the newest. The version taken is
 *   written to lib/libmpv-version.txt, which the installer ships.
 *   macOS and Linux use the system's libmpv (`brew install mpv`).
 *
 *   bun scripts/fetch-libmpv.ts
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const WRAPPER_TAG = "v0.1.1";
const WRAPPER_URL = `https://github.com/nini22P/libmpv-wrapper/releases/download/${WRAPPER_TAG}`;
const MPV_RELEASE = process.env.MPV_RELEASE ?? "latest";
const MPV_URL =
  MPV_RELEASE === "latest"
    ? "https://github.com/zhongfly/mpv-winbuild/releases/latest/download"
    : `https://github.com/zhongfly/mpv-winbuild/releases/download/${MPV_RELEASE}`;

const root = join(import.meta.dir, "..");
const target = join(root, "src-tauri", "lib");
const temp = join(root, ".libmpv-download");

const os =
  process.platform === "win32"
    ? "windows"
    : process.platform === "darwin"
      ? "macos"
      : "linux";
const arch = process.arch === "arm64" ? "aarch64" : "x86_64";
const wrapperFile =
  os === "windows"
    ? "libmpv-wrapper.dll"
    : os === "macos"
      ? "libmpv-wrapper.dylib"
      : "libmpv-wrapper.so";

/** The sums file of a release, as "name → sha256". */
const sums = async (base: string) => {
  const text = await (await fetch(`${base}/sha256.txt`)).text();
  const map = new Map<string, string>();
  for (const line of text.split("\n")) {
    const [hash, name] = line.trim().split(/\s+\*?/);
    if (hash && name) map.set(name, hash.toLowerCase());
  }
  return map;
};

const download = async (url: string, expected: string, file: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== expected) {
    throw new Error(`${url}: SHA-256 ${actual}, expected ${expected}`);
  }
  await Bun.write(file, bytes);
};

const extract = (archive: string, into: string) => {
  mkdirSync(into, { recursive: true });
  // 7-Zip on the Windows runners; bsdtar (tar) reads zip and 7z elsewhere.
  const sevenZip = spawnSync("7z", ["x", "-y", `-o${into}`, archive], {
    stdio: "inherit",
  });
  if (sevenZip.status === 0) return;
  const tar = spawnSync("tar", ["-xf", archive, "-C", into], {
    stdio: "inherit",
  });
  if (tar.status !== 0) throw new Error(`could not unpack ${archive}`);
};

const find = (dir: string, name: string): string | undefined => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      const found = find(path, name);
      if (found) return found;
    } else if (entry === name) {
      return path;
    }
  }
  return undefined;
};

const install = (dir: string, name: string) => {
  const found = find(dir, name);
  if (!found) throw new Error(`${name} is not in the archive`);
  renameSync(found, join(target, name));
  console.log(`  ${name}`);
};

rmSync(temp, { recursive: true, force: true });
mkdirSync(temp, { recursive: true });
mkdirSync(target, { recursive: true });

console.log(`libmpv-wrapper ${WRAPPER_TAG} (${os}-${arch})`);
const wrapperZip = `libmpv-wrapper-${os}-${arch}.zip`;
const wrapperSum = (await sums(WRAPPER_URL)).get(wrapperZip);
if (!wrapperSum) throw new Error(`${wrapperZip} is not in ${WRAPPER_TAG}`);
await download(
  `${WRAPPER_URL}/${wrapperZip}`,
  wrapperSum,
  join(temp, wrapperZip),
);
extract(join(temp, wrapperZip), join(temp, "wrapper"));
install(join(temp, "wrapper"), wrapperFile);

if (os === "windows") {
  console.log(`libmpv (mpv-winbuild ${MPV_RELEASE})`);
  const mpvSums = await sums(MPV_URL);
  // The LGPL build for every x86-64 CPU, not the v3 one that needs AVX2.
  const name = [...mpvSums.keys()].find(
    (file) =>
      file.startsWith(`mpv-dev-lgpl-${arch}-`) && !file.includes("-v3-"),
  );
  if (!name) throw new Error(`no mpv-dev-lgpl-${arch} in ${MPV_RELEASE}`);
  await download(
    `${MPV_URL}/${name}`,
    mpvSums.get(name) as string,
    join(temp, name),
  );
  extract(join(temp, name), join(temp, "mpv"));
  install(join(temp, "mpv"), "libmpv-2.dll");
  writeFileSync(join(target, "libmpv-version.txt"), `${name}\n`);
}

rmSync(temp, { recursive: true, force: true });
if (!existsSync(join(target, wrapperFile))) process.exit(1);
