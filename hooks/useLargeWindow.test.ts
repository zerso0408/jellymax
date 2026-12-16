import { cardScaleFor, isLargeWindow } from "./useLargeWindow";

describe("isLargeWindow", () => {
  it("keeps a phone a phone, on its side too", () => {
    expect(isLargeWindow(402, 874)).toBe(false);
    expect(isLargeWindow(874, 402)).toBe(false);
  });

  it("takes an iPad either way round", () => {
    expect(isLargeWindow(820, 1180)).toBe(true);
    expect(isLargeWindow(1180, 820)).toBe(true);
  });

  it("gives an iPad app in a narrow Split View slot the phone layout", () => {
    expect(isLargeWindow(375, 1180)).toBe(false);
  });
});

describe("cardScaleFor", () => {
  it("leaves the phone's cards as they are", () => {
    expect(cardScaleFor(402, 874)).toBe(1);
  });

  it("grows them a little on an 11 inch iPad, the same in landscape", () => {
    const portrait = cardScaleFor(820, 1180);
    expect(portrait).toBeGreaterThan(1);
    expect(portrait).toBeLessThan(1.2);
    expect(cardScaleFor(1180, 820)).toBe(portrait);
  });

  it("stops at the cap on a 13 inch iPad and on a large Mac window", () => {
    expect(cardScaleFor(1032, 1376)).toBe(1.2);
    expect(cardScaleFor(2400, 1400)).toBe(1.2);
  });
});
