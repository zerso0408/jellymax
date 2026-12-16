import { createStore } from "jotai";
import { SEASON_MEMORY_STORAGE_KEY } from "@/constants/Series";
import { clearMmkv } from "@/test-utils/mmkv";
import { storage } from "@/utils/mmkv";
import { seasonIndexAtom } from "./seasonMemory";

beforeEach(() => clearMmkv());

// The memory is read as the app loads it, so a start is the module loaded
// anew over what the storage holds.
const startAppWith = (stored: string | undefined) => {
  let read: unknown;
  jest.isolateModules(() => {
    const { storage: freshStorage } = require("@/utils/mmkv");
    if (stored !== undefined) {
      freshStorage.set(SEASON_MEMORY_STORAGE_KEY, stored);
    }
    const { seasonIndexAtom: atom } = require("./seasonMemory");
    read = createStore().get(atom);
  });
  return read;
};

test("the season a series is left on is stored", () => {
  createStore().set(seasonIndexAtom, { "series-1": 3, "series-2": "Specials" });

  expect(JSON.parse(storage.getString(SEASON_MEMORY_STORAGE_KEY)!)).toEqual({
    "series-1": 3,
    "series-2": "Specials",
  });
});

test("the app starts with the stored seasons", () => {
  expect(startAppWith(JSON.stringify({ "series-1": 3 }))).toEqual({
    "series-1": 3,
  });
});

test("a damaged memory opens every series on its default season", () => {
  expect(startAppWith("{not json")).toEqual({});
  expect(startAppWith(undefined)).toEqual({});
});
