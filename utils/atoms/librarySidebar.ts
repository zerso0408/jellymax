import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { LIBRARY_SIDEBAR_COLLAPSED_KEY } from "@/constants/LibraryOverview";
import { storage } from "@/utils/mmkv";

/**
 * The library the Libraries tab shows. Shared, because the sidebar beside a
 * music or book library picks it from a page of its own.
 */
export const selectedLibraryIdAtom = atom<string | undefined>(undefined);

/** Whether the web's library sidebar shows its icons only, kept across starts. */
export const librarySidebarCollapsedAtom = atomWithStorage<boolean>(
  LIBRARY_SIDEBAR_COLLAPSED_KEY,
  false,
  {
    getItem: (key, initialValue) => storage.getBoolean(key) ?? initialValue,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => {
      storage.remove(key);
    },
  },
  // Read at once, or the sidebar opens and folds again at every start.
  { getOnInit: true },
);
