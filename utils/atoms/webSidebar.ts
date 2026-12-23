import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { createContext } from "react";
import { APP_SIDEBAR_HIDDEN_KEY } from "@/constants/WebSidebar";
import { storage } from "@/utils/mmkv";

/**
 * How wide the page beside a sidebar frame was laid out, measured; null
 * outside a frame or before its first layout. On an iPad the tabs' own
 * sidebar stands over the window's left edge as a safe-area inset that only
 * the native views see, so the room left is measured rather than worked out.
 */
export const SidebarPaneWidthContext = createContext<number | null>(null);

/**
 * What a pick in the app's sidebar does besides opening its page: over the
 * page (an upright iPad) it puts the sidebar away, as Apple's own; beside it,
 * nothing (null).
 */
export const AppSidebarPickContext = createContext<(() => void) | null>(null);

/**
 * Whether the sidebar is put away where it stands beside the page: the choice
 * made there, kept across starts.
 */
const besideHiddenAtom = atomWithStorage<boolean>(
  APP_SIDEBAR_HIDDEN_KEY,
  false,
  {
    getItem: (key, initialValue) => storage.getBoolean(key) ?? initialValue,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => {
      storage.remove(key);
    },
  },
  { getOnInit: true },
);

/**
 * Whether the app's sidebar lies over the page instead of beside it: an iPad
 * held upright, as Apple's own sidebars there. Set by AppSidebarFrame.
 */
export const appSidebarOverlayAtom = atom(false);

/** Over the page, whether it is out: never kept, it starts put away. */
export const appSidebarOverlayOpenAtom = atom(false);

/**
 * Whether the app's sidebar (AppSidebar) is put away, the page taking the
 * whole window and a menu button bringing it back. Beside the page it is the
 * choice kept across starts; over it, the sidebar comes out only when asked
 * and goes away again after a pick, so held upright the iPad never changes
 * what the wide one keeps.
 */
export const appSidebarHiddenAtom = atom(
  (get) =>
    get(appSidebarOverlayAtom)
      ? !get(appSidebarOverlayOpenAtom)
      : get(besideHiddenAtom),
  (get, set, hidden: boolean) => {
    if (get(appSidebarOverlayAtom)) set(appSidebarOverlayOpenAtom, !hidden);
    else set(besideHiddenAtom, hidden);
  },
);

/**
 * How many focused screens leave the header's leading corner free for the
 * floating button that brings the app's sidebar back: a screen with a back
 * button there does not count. Counted, not a flag, as a tab switch focuses
 * the new screen before it blurs the old one.
 */
export const sidebarToggleSpotsAtom = atom(0);

/**
 * How many focused screens leave the left edge free for a swipe that brings
 * the app's sidebar out: every screen offering the floating ☰, and Home, whose
 * ☰ is in its own header group. Counted as `sidebarToggleSpotsAtom` is.
 */
export const sidebarSwipeSpotsAtom = atom(0);
