import { rowArrowStep, rowArrows } from "./webRowArrows";

describe("rowArrows", () => {
  it("shows only the forward arrow at the start of a row", () => {
    expect(rowArrows(0, 2000, 800)).toEqual({ back: false, forward: true });
  });

  it("shows both along the way, and only back at the end", () => {
    expect(rowArrows(400, 2000, 800)).toEqual({ back: true, forward: true });
    expect(rowArrows(1200, 2000, 800)).toEqual({ back: true, forward: false });
  });

  // Browsers stop a smooth scroll a fraction short of the end.
  it("counts a row a pixel from its end as at it", () => {
    expect(rowArrows(1199.5, 2000, 800).forward).toBe(false);
    expect(rowArrows(0.5, 2000, 800).back).toBe(false);
  });
});

describe("rowArrowStep", () => {
  it("moves most of a row's width, keeping a card of the last view in sight", () => {
    expect(rowArrowStep(1000)).toBe(800);
  });
});
