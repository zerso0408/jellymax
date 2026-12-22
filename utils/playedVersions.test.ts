import {
  PLAYED_VERSIONS_MAX_ITEMS,
  PLAYED_VERSIONS_STORAGE_KEY,
} from "@/constants/VersionChoice";
import { clearMmkv } from "@/test-utils/mmkv";
import { storage } from "@/utils/mmkv";
import { getPlayedVersion, rememberPlayedVersion } from "./playedVersions";

beforeEach(clearMmkv);

test("remembers the version an item was last played in", () => {
  expect(getPlayedVersion("movie")).toBeUndefined();
  rememberPlayedVersion("movie", "1080p");
  rememberPlayedVersion("movie", "4k");
  expect(getPlayedVersion("movie")).toBe("4k");
});

test("drops the item played longest ago once it is full", () => {
  rememberPlayedVersion("first", "a");
  rememberPlayedVersion("second", "a");
  for (let i = 0; i < PLAYED_VERSIONS_MAX_ITEMS - 2; i++) {
    rememberPlayedVersion(`other-${i}`, "a");
  }
  rememberPlayedVersion("first", "b");
  rememberPlayedVersion("last", "a");
  expect(getPlayedVersion("first")).toBe("b");
  expect(getPlayedVersion("second")).toBeUndefined();
});

test("starts over when what is stored cannot be read", () => {
  storage.set(PLAYED_VERSIONS_STORAGE_KEY, "{broken");
  expect(getPlayedVersion("movie")).toBeUndefined();
  rememberPlayedVersion("movie", "4k");
  expect(getPlayedVersion("movie")).toBe("4k");
});
