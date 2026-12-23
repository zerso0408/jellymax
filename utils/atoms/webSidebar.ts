import { atom, useAtomValue } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { createContext, useContext } from "react";
import { Platform } from "react-native";
import {
  APP_SIDEBAR_HIDDEN_KEY,
  WEB_SIDEBAR_COLLAPSED_KEY,
} from "@/constants/WebSidebar";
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

/**
 * Whether the sidebar around this point can fold to its icons. A browser or
 * desktop window's always can; on an iPad only the ones that ask for it
 * (WebSidebarFrame's `collapsible`), as its menu button pushes the entries
 * down under the header.
 */
export const SidebarCollapsibleContext = createContext(Platform.OS === "web");

/** Whether the sidebar around this point shows its icons only. */
export const useSidebarCollapsed = () => {
  const collapsible = useContext(SidebarCollapsibleContext);
  const collapsed = useAtomValue(webSidebarCollapsedAtom);
  return collapsible && collapsed;
};

/**
 * How wide the page beside a sidebar frame was laid out, measured; null
 * outside a frame or before its first layout. On an iPad the tabs' own
 * sidebar stands over the window's left edge as a safe-area inset that only
 * the native views see, so the room left is measured rather than worked out.
 */
export const SidebarPaneWidthContext = createContext<number | null>(null);

/**
 * Whether the app's sidebar on a wide iPad (AppSidebar) is put away, the page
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
