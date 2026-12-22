import i18n from "i18next";
import { WEB_HEADER_HEIGHT } from "@/constants/WebHeader";
import {
  WINDOW_BUTTON_WIDTH,
  WINDOW_BUTTONS_WIDTH,
} from "@/constants/WindowChrome";
import { isTauri } from "./tauri";

/**
 * The desktop app's title bar on Windows. The window has no bar of the
 * system's (`decorations` in tauri.conf.json), so the page's own top strip is
 * it: it drags the window, a double click maximizes, and three buttons sit at
 * its end. They hang on the body as plain elements rather than in React's
 * tree, since the player hides everything there but itself (`punchThrough`).
 */

/** Whether the page draws the window's buttons. A Mac keeps the system's bar. */
export const hasWindowChrome = (): boolean =>
  isTauri() && /Windows/.test(navigator.userAgent);

export interface WindowChromeInsets {
  top: number;
  right: number;
}

export const NO_CHROME_INSETS: WindowChromeInsets = { top: 0, right: 0 };
const CHROME_INSETS: WindowChromeInsets = {
  top: WEB_HEADER_HEIGHT,
  right: WINDOW_BUTTONS_WIDTH,
};

let fullscreen = false;
const listeners = new Set<() => void>();

export const subscribeWindowChrome = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** What the window's buttons cover at the top right; nothing in full screen. */
export const windowChromeInsets = (): WindowChromeInsets =>
  hasWindowChrome() && !fullscreen ? CHROME_INSETS : NO_CHROME_INSETS;

const CONTROL =
  'a,button,input,select,textarea,label,[contenteditable="true"],[tabindex]:not([tabindex="-1"]),[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="slider"],[role="switch"]';

/**
 * Whether a press here moves the window: in the top strip, and not on a
 * control. A press area as large as the window (the player's, the one behind
 * a menu) is no control in this sense, or the window could not be moved there.
 */
export const dragsWindow = (
  target: Element | null,
  clientY: number,
  viewport: { width: number; height: number },
): boolean => {
  if (clientY >= WEB_HEADER_HEIGHT) return false;
  for (let node = target; node; node = node.parentElement) {
    // Gesture Handler's buttons carry no role, only the hand cursor.
    if (!node.matches(CONTROL) && getComputedStyle(node).cursor !== "pointer")
      continue;
    const box = node.getBoundingClientRect();
    const fillsWindow =
      box.width >= viewport.width * 0.9 && box.height >= viewport.height * 0.5;
    if (!fillsWindow) return false;
  }
  return true;
};

const ICONS = {
  minimize: '<path d="M0 5.5h10"/>',
  maximize: '<rect x="0.5" y="0.5" width="9" height="9" rx="1"/>',
  restore:
    '<rect x="0.5" y="2.5" width="7" height="7" rx="1"/><path d="M2.5 2.5v-1a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1"/>',
  close: '<path d="M0.5 0.5l9 9M9.5 0.5l-9 9"/>',
};

const icon = (name: keyof typeof ICONS) =>
  `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="white" stroke-width="1" aria-hidden="true">${ICONS[name]}</svg>`;

const makeButton = (hover: string, onClick: () => void) => {
  const button = document.createElement("button");
  button.type = "button";
  // Out of the tab order, as the system's: the keyboard has Alt+F4 and Win.
  button.tabIndex = -1;
  Object.assign(button.style, {
    width: `${WINDOW_BUTTON_WIDTH}px`,
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    padding: "0",
    background: "transparent",
    transition: "background-color 100ms",
  });
  button.addEventListener("mouseenter", () => {
    button.style.backgroundColor = hover;
  });
  button.addEventListener("mouseleave", () => {
    button.style.backgroundColor = "transparent";
  });
  button.addEventListener("click", onClick);
  return button;
};

/** Puts the buttons and the dragging in place. Gives back what removes them. */
export const installWindowChrome = (): (() => void) => {
  if (!hasWindowChrome()) return () => {};
  const appWindow = import("@tauri-apps/api/window").then(
    ({ getCurrentWindow }) => getCurrentWindow(),
  );

  const bar = document.createElement("div");
  bar.dataset.app = "window-buttons";
  Object.assign(bar.style, {
    position: "fixed",
    top: "0",
    right: "0",
    height: `${WEB_HEADER_HEIGHT}px`,
    display: "flex",
    // Over the dialogs, whose layer is 9999.
    zIndex: "10000",
    transition: "opacity 150ms",
  });
  const minimize = makeButton("rgba(255,255,255,0.1)", () => {
    void appWindow.then((w) => w.minimize());
  });
  const maximize = makeButton("rgba(255,255,255,0.1)", () => {
    void appWindow.then((w) => w.toggleMaximize());
  });
  const close = makeButton("#c42b1c", () => {
    void appWindow.then((w) => w.close());
  });
  minimize.innerHTML = icon("minimize");
  close.innerHTML = icon("close");
  bar.append(minimize, maximize, close);
  document.body.appendChild(bar);

  const label = (maximized: boolean) => {
    minimize.setAttribute("aria-label", i18n.t("window_controls.minimize"));
    maximize.setAttribute(
      "aria-label",
      maximized
        ? i18n.t("window_controls.restore")
        : i18n.t("window_controls.maximize"),
    );
    close.setAttribute("aria-label", i18n.t("common.close"));
  };

  const refresh = async () => {
    const w = await appWindow;
    const [full, maximized] = await Promise.all([
      w.isFullscreen(),
      w.isMaximized(),
    ]);
    maximize.innerHTML = icon(maximized ? "restore" : "maximize");
    label(maximized);
    bar.style.display = full ? "none" : "flex";
    if (full === fullscreen) return;
    fullscreen = full;
    for (const listener of listeners) listener();
  };
  void refresh();
  // Entering or leaving full screen and maximizing all resize the window.
  const onResize = () => void refresh();
  window.addEventListener("resize", onResize);

  // The player hides the pointer with its controls while a film runs
  // (usePointerRevealsControls); the buttons go and come with it.
  const pointer = new MutationObserver(() => {
    const hidden = document.body.style.cursor === "none";
    bar.style.opacity = hidden ? "0" : "1";
  });
  pointer.observe(document.body, { attributeFilter: ["style"] });

  const onMouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || fullscreen) return;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    if (!dragsWindow(event.target as Element | null, event.clientY, viewport))
      return;
    event.preventDefault();
    void appWindow.then((w) =>
      event.detail === 2 ? w.toggleMaximize() : w.startDragging(),
    );
  };
  document.addEventListener("mousedown", onMouseDown);

  return () => {
    window.removeEventListener("resize", onResize);
    document.removeEventListener("mousedown", onMouseDown);
    pointer.disconnect();
    bar.remove();
  };
};
