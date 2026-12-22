import { nextEnabledIndex, placePopover } from "./popoverPlacement";

const window = { width: 1200, height: 800 };
const menu = { width: 240, height: 300 };

describe("placePopover", () => {
  it("opens under a button, its left edge on the button's", () => {
    const place = placePopover(
      { x: 100, y: 100, width: 40, height: 40 },
      menu,
      window,
    );
    // 6 below the button.
    expect(place).toEqual({ left: 100, top: 146, maxHeight: 646 });
  });

  // The media options sit at the foot of a detail page: under them the menu
  // was cut by the window.
  it("opens above a button near the bottom of the window", () => {
    const place = placePopover(
      { x: 100, y: 700, width: 40, height: 40 },
      menu,
      window,
    );
    expect(place.top).toBe(700 - 6 - 300);
  });

  it("opens at the point of a right click, with no gap", () => {
    const place = placePopover(
      { x: 300, y: 200, width: 0, height: 0 },
      menu,
      window,
    );
    expect(place).toMatchObject({ left: 300, top: 200 });
  });

  it("is pushed in from the right edge it would cross", () => {
    const place = placePopover(
      { x: 1150, y: 100, width: 0, height: 0 },
      menu,
      window,
    );
    expect(place.left).toBe(1200 - 8 - 240);
  });

  it("fits a menu taller than either side into the larger, to scroll", () => {
    const place = placePopover(
      { x: 100, y: 300, width: 40, height: 40 },
      { width: 240, height: 2000 },
      window,
    );
    // Below: 800 - 8 - 346 = 446; above: 300 - 6 - 8 = 286.
    expect(place).toEqual({ left: 100, top: 346, maxHeight: 446 });
  });
});

describe("nextEnabledIndex", () => {
  it("takes the first row going down from none, the last going up", () => {
    expect(nextEnabledIndex([false, false, false], undefined, 1)).toBe(0);
    expect(nextEnabledIndex([false, false, false], undefined, -1)).toBe(2);
  });

  it("skips disabled rows and wraps at the ends", () => {
    expect(nextEnabledIndex([false, true, false], 0, 1)).toBe(2);
    expect(nextEnabledIndex([false, true, false], 2, 1)).toBe(0);
    expect(nextEnabledIndex([false, true, false], 0, -1)).toBe(2);
  });

  it("finds nothing in a menu of disabled rows", () => {
    expect(nextEnabledIndex([true, true], undefined, 1)).toBeUndefined();
  });
});
