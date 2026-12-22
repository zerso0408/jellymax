import { atomWithStorage } from "jotai/utils";
import { WEB_SIDEBAR_COLLAPSED_KEY } from "@/constants/WebSidebar";
import { storage } from "@/utils/mmkv";

/** Whether the web's sidebar shows its icons only, kept across starts. */
export const webSidebarCollapsedAtom = atomWithStorage<boolean>(
  WEB_SIDEBAR_COLLAPSED_KEY,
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
