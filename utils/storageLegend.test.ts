import { storageLegend } from "./storageLegend";

const GB = 1024 ** 3;

describe("storageLegend", () => {
  it("splits the disk into the downloads, the rest in use and the free space", () => {
    const legend = storageLegend({
      appSize: 2 * GB,
      total: 500 * GB,
      remaining: 250 * GB,
    });
    expect(legend.map((entry) => [entry.key, entry.bytes / GB])).toEqual([
      ["downloads", 2],
      ["other", 248],
      ["free", 250],
    ]);
  });

  // Downloads of a few GB on a large phone came to "App 0.00%".
  it("names a small download set by its size, not a share that rounds to 0", () => {
    const [downloads] = storageLegend({
      appSize: 300 * 1024 ** 2,
      total: 500 * GB,
      remaining: 250 * GB,
    });
    expect(downloads.bytes).toBeGreaterThan(0);
    expect(downloads.labelKey).toBe("home.settings.storage.downloads_usage");
  });

  it("never reports a negative size when the volume answers oddly", () => {
    const legend = storageLegend({ appSize: 5, total: 10, remaining: 20 });
    for (const entry of legend) expect(entry.bytes).toBeGreaterThanOrEqual(0);
  });
});
