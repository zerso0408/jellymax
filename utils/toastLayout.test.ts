import { TOAST_MAX_WIDTH, TOAST_SIDE_MARGIN } from "@/constants/Values";
import { toastSideMargin } from "./toastLayout";

describe("toastSideMargin", () => {
  test("a phone keeps the library's margin", () => {
    expect(toastSideMargin(390)).toBe(TOAST_SIDE_MARGIN);
  });

  // On a Mac or an iPad the toast spanned the window and lay over the
  // header's back button for its whole duration.
  test("a wide window centers the toast at its widest", () => {
    const margin = toastSideMargin(1440);
    expect(margin).toBe((1440 - TOAST_MAX_WIDTH) / 2);
    expect(1440 - 2 * margin).toBe(TOAST_MAX_WIDTH);
  });

  test("never under the library's margin", () => {
    expect(toastSideMargin(TOAST_MAX_WIDTH)).toBe(TOAST_SIDE_MARGIN);
  });
});
