import { endsAtDate } from "./useEndsAt";

const TICKS_PER_MINUTE = 600_000_000;
const NOW = new Date(2026, 11, 16, 22, 0).getTime();

describe("endsAtDate", () => {
  it("adds the whole runtime to now when nothing was watched", () => {
    const date = endsAtDate(120 * TICKS_PER_MINUTE, undefined, NOW);
    expect(date?.getHours()).toBe(0);
    expect(date?.getMinutes()).toBe(0);
  });

  it("counts only what is left from the resume point", () => {
    const date = endsAtDate(120 * TICKS_PER_MINUTE, 90 * TICKS_PER_MINUTE, NOW);
    expect(date?.getHours()).toBe(22);
    expect(date?.getMinutes()).toBe(30);
  });

  it("has no end for an item without a runtime", () => {
    expect(endsAtDate(undefined, undefined, NOW)).toBeNull();
    expect(endsAtDate(0, undefined, NOW)).toBeNull();
  });
});
