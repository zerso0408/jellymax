import { atomWithStorage } from "jotai/utils";
import type { SeasonIndexState } from "@/components/series/SeasonDropdown";
import { SEASON_MEMORY_STORAGE_KEY } from "@/constants/Series";
import { storage } from "@/utils/mmkv";

const seasonMemoryStorage = {
  getItem: (key: string, initialValue: SeasonIndexState): SeasonIndexState => {
    const value = storage.getString(key);
    if (!value) return initialValue;
    try {
      return JSON.parse(value) as SeasonIndexState;
    } catch {
      return initialValue;
    }
  },
  setItem: (key: string, value: SeasonIndexState) => {
    storage.set(key, JSON.stringify(value));
  },
  removeItem: (key: string) => {
    storage.remove(key);
  },
};

/**
 * The season each series was last left on, by series id, on phone and TV:
 * a series opens there again, also after the app restarts.
 *
 * Read on init: the season list picks its default season as soon as the
 * seasons arrive, and a memory that loaded a render later would lose to it.
 */
export const seasonIndexAtom = atomWithStorage<SeasonIndexState>(
  SEASON_MEMORY_STORAGE_KEY,
  {},
  seasonMemoryStorage,
  { getOnInit: true },
);
