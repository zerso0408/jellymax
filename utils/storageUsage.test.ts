import { storageShares } from "./storageUsage";

describe("storageShares", () => {
  test("splits the volume into downloads, everything else and free", () => {
    expect(storageShares({ total: 100, remaining: 40, downloads: 10 })).toEqual(
      { downloads: 0.1, other: 0.5, free: 0.4 },
    );
  });

  test("never draws more than the used part as downloads", () => {
    const shares = storageShares({ total: 100, remaining: 90, downloads: 50 });
    expect(shares?.downloads).toBeCloseTo(0.1);
    expect(shares?.other).toBe(0);
    expect(shares?.free).toBe(0.9);
  });

  test("nothing without a volume size", () => {
    expect(storageShares({ total: 0, remaining: 0, downloads: 0 })).toBeNull();
  });
});
