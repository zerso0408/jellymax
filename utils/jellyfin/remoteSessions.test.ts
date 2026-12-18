import type { SessionInfoDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  nextRemotePosition,
  remoteControlSessions,
  remotePositionTicks,
  remoteTitleLines,
} from "./remoteSessions";

const SECOND = 10_000_000;

const device = (
  id: string,
  overrides: Partial<SessionInfoDto> = {},
): SessionInfoDto => ({
  Id: id,
  DeviceId: `device-${id}`,
  DeviceName: id,
  SupportsRemoteControl: true,
  PlayableMediaTypes: ["Audio", "Video"],
  ...overrides,
});

describe("remoteControlSessions", () => {
  test("lists what plays first, then by name", () => {
    const sessions = [
      device("tv-b"),
      device("tv-a"),
      device("tv-c", { NowPlayingItem: { Id: "film" } }),
    ];
    expect(
      remoteControlSessions(sessions, "phone").map(({ Id }) => Id),
    ).toEqual(["tv-c", "tv-a", "tv-b"]);
  });

  test("leaves out this phone and what cannot be controlled", () => {
    const sessions = [
      device("phone"),
      device("closed", { SupportsRemoteControl: false }),
      device("speaker", { PlayableMediaTypes: ["Audio"] }),
    ];
    expect(remoteControlSessions(sessions, "device-phone")).toEqual([]);
  });
});

describe("remoteTitleLines", () => {
  test("puts an episode under its series", () => {
    expect(
      remoteTitleLines({
        Type: "Episode",
        Name: "Pilot",
        SeriesName: "Show",
        ParentIndexNumber: 0,
        IndexNumber: 1,
      }),
    ).toEqual({ title: "Show", subtitle: "S0:E1 · Pilot" });
  });
});

describe("the position between two reports", () => {
  const playing = (
    seconds: number,
    { paused = false, itemId = "film" } = {},
  ): SessionInfoDto => ({
    NowPlayingItem: { Id: itemId },
    PlayState: { PositionTicks: seconds * SECOND, IsPaused: paused },
  });

  test("counts on while the same report is read again", () => {
    const first = nextRemotePosition(null, playing(60), 1000);
    const again = nextRemotePosition(first, playing(60), 4000);
    expect(remotePositionTicks(again, 6000)).toBe(65 * SECOND);
  });

  test("stands still from a pause on", () => {
    const first = nextRemotePosition(null, playing(60), 1000);
    const paused = nextRemotePosition(
      first,
      playing(60, { paused: true }),
      4000,
    );
    expect(remotePositionTicks(paused, 60_000)).toBe(63 * SECOND);
  });

  test("takes a new report, and another title's start", () => {
    const first = nextRemotePosition(null, playing(60), 1000);
    expect(nextRemotePosition(first, playing(10), 2000).ticks).toBe(
      10 * SECOND,
    );
    const other = nextRemotePosition(
      first,
      playing(60, { itemId: "other" }),
      9000,
    );
    expect(other.ticks).toBe(60 * SECOND);
  });

  test("does not run past the end", () => {
    const first = nextRemotePosition(null, playing(60), 0);
    expect(remotePositionTicks(first, 100_000, 90 * SECOND)).toBe(90 * SECOND);
  });
});
