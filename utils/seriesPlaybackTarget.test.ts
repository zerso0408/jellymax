import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { getSeriesPlaybackTarget } from "./seriesPlaybackTarget";

const episode = (
  id: string,
  season: number,
  played: boolean,
  playbackPositionTicks = 0,
): BaseItemDto => ({
  Id: id,
  ParentIndexNumber: season,
  UserData: {
    Key: id,
    Played: played,
    PlaybackPositionTicks: playbackPositionTicks,
  },
});

describe("getSeriesPlaybackTarget", () => {
  test("prefers the episode currently in progress", () => {
    const target = getSeriesPlaybackTarget([
      episode("first-unplayed", 1, false),
      episode("in-progress", 3, false, 10_000),
    ]);

    expect(target?.Id).toBe("in-progress");
    expect(target?.ParentIndexNumber).toBe(3);
  });

  test("falls back through the first unplayed and first episode", () => {
    expect(
      getSeriesPlaybackTarget([
        episode("played", 1, true),
        episode("next", 2, false),
      ])?.Id,
    ).toBe("next");
    expect(
      getSeriesPlaybackTarget([
        episode("first", 1, true),
        episode("second", 2, true),
      ])?.Id,
    ).toBe("first");
  });

  // A skipped episode early on is not where the user is: the series page said
  // "Play S4:E11" while Next Up offered S8:E6.
  test("goes on after the last watched episode, past one skipped earlier", () => {
    expect(
      getSeriesPlaybackTarget([
        episode("s4e10", 4, true),
        episode("s4e11-skipped", 4, false),
        episode("s8e5", 8, true),
        episode("s8e6", 8, false),
        episode("s8e7", 8, false),
      ])?.Id,
    ).toBe("s8e6");
  });

  test("comes back to a skipped episode once the last one is watched", () => {
    expect(
      getSeriesPlaybackTarget([
        episode("e1", 1, true),
        episode("e2-skipped", 1, false),
        episode("e3", 1, true),
      ])?.Id,
    ).toBe("e2-skipped");
  });

  test("returns undefined without episodes", () => {
    expect(getSeriesPlaybackTarget([])).toBeUndefined();
  });
});
