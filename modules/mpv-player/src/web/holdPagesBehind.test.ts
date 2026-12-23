import { heldWindow } from "@/utils/desktop/heldWindow";
import { holdPagesBehind } from "./holdPagesBehind";

const box = (width: number, height: number) => ({
  style: { width: "", height: "", flex: "1" },
  offsetWidth: width,
  offsetHeight: height,
});

/** A page under the player, and the player's screen beside it. */
const makePage = () => {
  const listeners = new Set<() => void>();
  const view = {
    innerWidth: 1280,
    innerHeight: 800,
    screen: { width: 2560, height: 1440 },
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  };
  const body = {};
  const behind = box(1280, 800);
  const hidden = box(0, 0);
  const screen: any = {};
  const root = { children: [behind, hidden, screen], parentElement: body };
  screen.parentElement = root;
  const video = {
    ownerDocument: { defaultView: view, body },
    closest: () => screen,
  } as unknown as HTMLElement;
  const resize = (width: number, height: number) => {
    view.innerWidth = width;
    view.innerHeight = height;
    for (const listener of [...listeners]) listener();
  };
  return { behind, hidden, video, resize };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

test("keeps the page under the player at its size, and gives it back", () => {
  const { behind, hidden, video } = makePage();
  const release = holdPagesBehind(video);

  expect(behind.style).toEqual({
    width: "1280px",
    height: "800px",
    flex: "none",
  });
  // An inactive tab has no size to keep; zero would stay on it.
  expect(hidden.style.width).toBe("");
  expect(heldWindow()).not.toBeNull();

  release();
  expect(behind.style).toEqual({ width: "", height: "", flex: "1" });
  expect(heldWindow()).toBeNull();
});

test("leaving in full screen waits for the window to be back", () => {
  const { behind, video, resize } = makePage();
  const release = holdPagesBehind(video);
  resize(2560, 1440);
  release();
  // Taking the player down held everything up for longer than a short timer.
  jest.advanceTimersByTime(2000);
  resize(2546, 1432);
  expect(behind.style.width).toBe("1280px");

  resize(1280, 800);
  jest.advanceTimersByTime(0);
  expect(behind.style.width).toBe("");
});

test("a window back from full screen at another size gets its pages soon", () => {
  const { behind, video, resize } = makePage();
  const release = holdPagesBehind(video);
  resize(2560, 1440);
  release();
  resize(1600, 900);
  jest.runOnlyPendingTimers();
  jest.runOnlyPendingTimers();
  expect(behind.style.width).toBe("");
});

test("a window resized while playing gets its pages at once", () => {
  const { behind, video, resize } = makePage();
  const release = holdPagesBehind(video);
  resize(1600, 900);
  release();
  expect(behind.style.width).toBe("");
});
