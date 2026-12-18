import { MENU_ANCHOR_LIFETIME_MS } from "@/constants/Hover";
import {
  noteMenuAnchor,
  pressClosesMenuSheet,
  setMenuSheetOpen,
  takeMenuAnchor,
} from "./menuAnchor";

describe("the menu anchor", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    noteMenuAnchor(null);
  });
  afterEach(() => jest.useRealTimers());

  it("goes to the first sheet that opens, and to no other", () => {
    noteMenuAnchor(7);
    expect(takeMenuAnchor()).toBe(7);
    expect(takeMenuAnchor()).toBeUndefined();
  });

  // A long press can open something else than a sheet, a dialog say: a sheet
  // opened later must not point at that card.
  it("is forgotten when no sheet followed", () => {
    noteMenuAnchor(7);
    jest.advanceTimersByTime(MENU_ANCHOR_LIFETIME_MS);
    expect(takeMenuAnchor()).toBeUndefined();
  });
});

describe("a press while a menu's sheet is open", () => {
  it("closes the sheet and does no more, once", () => {
    setMenuSheetOpen(true);
    expect(pressClosesMenuSheet()).toBe(true);
    expect(pressClosesMenuSheet()).toBe(false);
  });

  it("is an ordinary press once the sheet was answered", () => {
    setMenuSheetOpen(true);
    setMenuSheetOpen(false);
    expect(pressClosesMenuSheet()).toBe(false);
  });
});
