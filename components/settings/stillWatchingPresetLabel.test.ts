import { stillWatchingPresetLabel } from "./stillWatchingPresetLabel";

const t = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key}:${JSON.stringify(options)}` : key) as never;

// "Short" alone said nothing of when the question comes; someone asleep
// after a few episodes is what it is for.
describe("stillWatchingPresetLabel", () => {
  test("names the episodes a preset asks after", () => {
    expect(stillWatchingPresetLabel(t, "default")).toBe(
      'home.settings.other.still_watching_preset_with_count:{"preset":"home.settings.other.still_watching_presets.default","count":3}',
    );
  });

  test("says off for a disabled prompt", () => {
    expect(stillWatchingPresetLabel(t, "disabled")).toBe(
      "home.settings.other.disabled",
    );
  });
});
