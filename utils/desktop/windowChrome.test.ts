import {
  dragsWindow,
  hasWindowChrome,
  NO_CHROME_INSETS,
  windowChromeInsets,
} from "./windowChrome";

const viewport = { width: 1280, height: 800 };

interface Box {
  control?: boolean;
  cursor?: string;
  width?: number;
  height?: number;
}

/** A target under its ancestors, innermost first. */
const under = (...boxes: Box[]) =>
  boxes.reduceRight<Element | null>(
    (parent, box) =>
      ({
        parentElement: parent,
        cursor: box.cursor ?? "auto",
        matches: () => !!box.control,
        getBoundingClientRect: () => ({
          width: box.width ?? 40,
          height: box.height ?? 40,
        }),
      }) as unknown as Element,
    null,
  );

beforeEach(() => {
  (globalThis as { getComputedStyle?: unknown }).getComputedStyle = (
    node: unknown,
  ) => node;
});

afterEach(() => {
  delete (globalThis as { getComputedStyle?: unknown }).getComputedStyle;
});

describe("dragsWindow", () => {
  it("moves the window from the bare top strip only", () => {
    expect(dragsWindow(under({}), 10, viewport)).toBe(true);
    expect(dragsWindow(under({}), 300, viewport)).toBe(false);
  });

  it("leaves a control and what is inside it to the click", () => {
    expect(dragsWindow(under({ control: true }), 10, viewport)).toBe(false);
    expect(dragsWindow(under({}, { control: true }), 10, viewport)).toBe(false);
  });

  it("knows a button by its hand cursor when it has no role", () => {
    expect(dragsWindow(under({ cursor: "pointer" }), 10, viewport)).toBe(false);
  });

  it("moves the window over a press area as large as the player's", () => {
    const area = { control: true, width: 1280, height: 800 };
    expect(dragsWindow(under(area), 10, viewport)).toBe(true);
  });
});

it("takes no room outside the desktop app", () => {
  expect(hasWindowChrome()).toBe(false);
  expect(windowChromeInsets()).toBe(NO_CHROME_INSETS);
});
