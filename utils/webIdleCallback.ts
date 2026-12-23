import { Platform } from "react-native";

/** How long a page waits, at most, before work it put off for an idle moment runs. */
const IDLE_FALLBACK_DELAY_MS = 1;

/**
 * Safari, and the Mac desktop app's WebView with it, has no
 * `requestIdleCallback`, which React Native and Chromium both give; an item
 * page that put its cast list off for it threw on open. A timer stands in.
 */
export const installIdleCallback = (
  scope: {
    requestIdleCallback?: unknown;
    cancelIdleCallback?: unknown;
  } = globalThis,
) => {
  if (typeof scope.requestIdleCallback === "function") return;
  scope.requestIdleCallback = (callback: IdleRequestCallback) => {
    const startedAt = Date.now();
    return setTimeout(
      () =>
        callback({
          didTimeout: false,
          timeRemaining: () => Math.max(0, 50 - (Date.now() - startedAt)),
        }),
      IDLE_FALLBACK_DELAY_MS,
    );
  };
  scope.cancelIdleCallback = (handle: ReturnType<typeof setTimeout>) =>
    clearTimeout(handle);
};

if (Platform.OS === "web") installIdleCallback();
