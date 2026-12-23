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
 * Whether the app's sidebar (AppSidebar) is put away, the page
 * taking the whole window and a menu button bringing it back. Kept across
 * starts.
 */
export const appSidebarHiddenAtom = atomWithStorage<boolean>(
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
