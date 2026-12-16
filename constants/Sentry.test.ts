import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OFFICIAL_APPLICATION_IDS } from "./Sentry";

const { expo } = JSON.parse(
  readFileSync(join(__dirname, "..", "app.json"), "utf8"),
);

// Only builds carrying these identifiers, as they are or with the suffix a
// sideloading tool appends, report into Streamyfin's Sentry project
// (utils/sentry.ts). JellyMax is a fork under its own identifiers, so the
// constant keeps upstream's list untouched and these specs pin the other
// direction: the fork's identifiers must never count as official, or its
// crashes would land in the upstream project.
describe("OFFICIAL_APPLICATION_IDS", () => {
  test("is upstream's identifier only", () => {
    expect(OFFICIAL_APPLICATION_IDS).toEqual([
      "com.fredrikburmester.streamyfin",
    ]);
  });

  test("does not hold the iOS and tvOS bundle identifier of app.json", () => {
    expect(OFFICIAL_APPLICATION_IDS).not.toContain(expo.ios.bundleIdentifier);
  });

  test("does not hold the Android application id of app.json", () => {
    expect(OFFICIAL_APPLICATION_IDS).not.toContain(expo.android.package);
  });

  test("is not a prefix of the fork's identifiers", () => {
    for (const id of [expo.ios.bundleIdentifier, expo.android.package]) {
      for (const official of OFFICIAL_APPLICATION_IDS) {
        expect(id.startsWith(`${official}.`)).toBe(false);
      }
    }
  });
});
