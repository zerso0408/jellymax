import * as Crypto from "expo-crypto";
import { useEffect, useMemo, useRef } from "react";
import { SAVED_FILTER_NAME_PARTS } from "@/constants/Filters";
import { useSettings } from "@/utils/atoms/settings";
import {
  type FilterPicks,
  picksKey,
  type SavedFilter,
  savedFiltersFor,
  setPicks,
} from "@/utils/library/savedFilters";

const NONE: SavedFilter[] = [];

/**
 * The user's saved filters as one list sees them: those that fit it, the one
 * it shows right now, and saving what it shows.
 */
export const useSavedFilters = ({
  offered,
  picks,
  labels,
  apply,
}: {
  /** The keys of the filters this list offers. */
  offered: string[];
  picks: FilterPicks;
  /** What the picks are called, for the name a new one is given. */
  labels: string[];
  /** Sets the list's filters to these picks, and clears the others. */
  apply: (picks: FilterPicks) => void;
}) => {
  const { settings, updateSettings } = useSettings();
  // A new function on every render, which the object below must not be.
  const latestUpdate = useRef(updateSettings);
  useEffect(() => {
    latestUpdate.current = updateSettings;
  });
  const all = settings?.savedFilters ?? NONE;
  const offeredKey = offered.join(",");
  const currentKey = picksKey(picks);

  const saved = useMemo(
    () => savedFiltersFor(all, offeredKey.split(",")),
    [all, offeredKey],
  );
  const isSet = Object.keys(setPicks(picks)).length > 0;
  const active = isSet
    ? saved.find((filter) => picksKey(filter.picks) === currentKey)
    : undefined;

  const suggestedName = labels.slice(0, SAVED_FILTER_NAME_PARTS).join(" · ");

  // One object while nothing changes: the library's bar of chips is drawn
  // anew with it. `currentKey` stands for the picks, new on every render.
  return useMemo(
    () => ({
      saved,
      active,
      /** There are picks, and none of the saved filters is the same. */
      canSave: isSet && !active,
      suggestedName,
      /** Shows a saved filter, or takes it off when it is the one shown. */
      toggle: (filter: SavedFilter) =>
        apply(filter.id === active?.id ? {} : filter.picks),
      save: (name: string) =>
        latestUpdate.current({
          savedFilters: [
            ...all,
            { id: Crypto.randomUUID(), name, picks: setPicks(picks) },
          ],
        }),
      rename: (id: string, name: string) =>
        latestUpdate.current({
          savedFilters: all.map((filter) =>
            filter.id === id ? { ...filter, name } : filter,
          ),
        }),
      remove: (id: string) =>
        latestUpdate.current({
          savedFilters: all.filter((other) => other.id !== id),
        }),
    }),
    [saved, active, isSet, suggestedName, currentKey, all, apply],
  );
};

export type SavedFilters = ReturnType<typeof useSavedFilters>;
