import { isTauri } from "./tauri";

/**
 * Whether the app fills the screen: the desktop app's window, or the page in
 * a browser.
 */
export const isFullscreen = async (): Promise<boolean> => {
  if (isTauri()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    return getCurrentWindow().isFullscreen();
  }
  return typeof document !== "undefined" && document.fullscreenElement != null;
};

/**
 * Fills the screen or leaves it. The desktop app turns its window into a
 * full screen one, where the video under the page goes with it; a browser
 * puts the page in full screen, the player's controls included.
 */
export const setFullscreen = async (fullscreen: boolean): Promise<void> => {
  if (isTauri()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setFullscreen(fullscreen);
    return;
  }
  if (typeof document === "undefined") return;
  if (fullscreen && !document.fullscreenElement) {
    await document.documentElement.requestFullscreen?.().catch(() => {});
  } else if (!fullscreen && document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
  }
};

export const toggleFullscreen = async (): Promise<void> =>
  setFullscreen(!(await isFullscreen()));
