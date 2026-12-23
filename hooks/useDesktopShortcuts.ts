import { TabActions } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import useRouter from "@/hooks/useAppRouter";
import { eventBus } from "@/utils/eventBus";

export type DesktopShortcut = "back" | "search";

export type ShortcutKey = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** Whether the key goes to a text field, which keeps its own keys. */
  inTextField: boolean;
  /** Whether a dialog or a menu is open: it answers Esc itself. */
  overlayOpen: boolean;
};

/**
 * What a key does on the desktop: Esc goes back a page, as the back button,
 * and `/` opens the search, the web's usual key for it. Ctrl+F stays the
 * browser's find. A key with a modifier, a key typed into a field, and Esc
 * while a dialog or menu is open are left alone.
 */
export const desktopShortcut = (key: ShortcutKey): DesktopShortcut | null => {
  if (key.ctrlKey || key.metaKey || key.altKey) return null;
  if (key.inTextField || key.overlayOpen) return null;
  if (key.key === "Escape") return "back";
  if (key.key === "/") return "search";
  return null;
};

// The search page takes this once it is shown: on the way there its field
// does not exist yet.
let searchFocusRequested = false;

/** Asks the search page, once it is shown, to take the keyboard. */
export const requestSearchFocus = () => {
  searchFocusRequested = true;
};

/** Whether a shortcut asked for the search field; answers yes once. */
export const takeSearchFocusRequest = () => {
  const requested = searchFocusRequested;
  searchFocusRequested = false;
  return requested;
};

const isTextField = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  if (!element?.tagName) return false;
  return (
    element.tagName === "INPUT" ||
    element.tagName === "TEXTAREA" ||
    element.isContentEditable
  );
};

/**
 * The keyboard shortcuts of the browser and desktop builds. Mounted once,
 * under the tabs; does nothing on a phone or a TV.
 */
export const useDesktopShortcuts = () => {
  const router = useRouter();
  // The stack the tabs are a screen of: this hook is mounted in their layout.
  const navigation = useNavigation();

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      const shortcut = desktopShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        inTextField: isTextField(event.target),
        // Our menus and dialogs, and every other modal, mark themselves so.
        overlayOpen: !!document.querySelector('[aria-modal="true"]'),
      });
      if (!shortcut) return;
      event.preventDefault();
      if (shortcut === "back") {
        if (router.canGoBack()) router.back();
        return;
      }
      requestSearchFocus();
      // A jump to the tab by name, sent to the tab navigator: its URL is "/",
      // which the home tab takes first, so navigating by path lands at home.
      const tabs = navigation
        .getState()
        ?.routes.find((route) => route.state?.type === "tab")?.state;
      if (tabs?.key) {
        navigation.dispatch({
          ...TabActions.jumpTo("(search)"),
          target: tabs.key,
        });
      }
      // Already there: the page is focused and takes the press at once.
      eventBus.emit("searchTabPressed");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [router, navigation]);
};

/** `useDesktopShortcuts` as a component, for a layout to render. */
export const DesktopShortcuts = () => {
  useDesktopShortcuts();
  return null;
};
