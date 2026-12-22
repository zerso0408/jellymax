import { renderHook } from "@testing-library/react-native";
import { webPlayerMutedAtom } from "@/utils/atoms/webPlayerVolume";
import { store } from "@/utils/store";
import type { WebPlayerEngine } from "./engine";
import { usePlayerKeys } from "./usePlayerKeys";

jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: {} }),
}));
jest.mock("@/utils/desktop/fullscreen", () => ({
  setFullscreen: jest.fn(async () => {}),
  toggleFullscreen: jest.fn(async () => {}),
}));

const listeners: Record<string, (event: any) => void> = {};
const original = (globalThis as any).document;

beforeEach(() => {
  (globalThis as any).document = {
    querySelector: () => null,
    addEventListener: (type: string, listener: any) => {
      listeners[type] = listener;
    },
    removeEventListener: () => {},
  };
});
afterEach(() => {
  (globalThis as any).document = original;
});

const press = (target: object) => {
  const preventDefault = jest.fn();
  listeners.mousedown({ target, preventDefault });
  return preventDefault;
};

// The clicked button kept the focus, and Space pressed it instead of pausing.
test("a click on a button leaves the focus where it was", async () => {
  await renderHook(() => usePlayerKeys({} as WebPlayerEngine));

  expect(press({ closest: () => ({}) })).toHaveBeenCalled();
  expect(press({ closest: () => null })).not.toHaveBeenCalled();
});

test("M mutes what the bar's button mutes", async () => {
  await renderHook(() => usePlayerKeys({} as WebPlayerEngine));
  const key = { key: "m", target: null, preventDefault: () => {} };

  listeners.keydown(key);
  expect(store.get(webPlayerMutedAtom)).toBe(true);
  listeners.keydown(key);
  expect(store.get(webPlayerMutedAtom)).toBe(false);
});
