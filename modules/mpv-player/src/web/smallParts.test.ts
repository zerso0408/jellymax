import { bufferedAhead } from "./bufferedAhead";
import { mediaControlAction } from "./desktopMediaControls";
import { progressPayload } from "./engine";
import { isHlsUrl } from "./htmlVideoEngine";
import { playerKeyAction } from "./playerKeys";

jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: {} }),
}));

const ranges = (...pairs: [number, number][]) => ({
  length: pairs.length,
  start: (index: number) => pairs[index][0],
  end: (index: number) => pairs[index][1],
});

describe("bufferedAhead", () => {
  it("is what the range the position is in holds past it", () => {
    expect(bufferedAhead(ranges([0, 10], [20, 50]), 25)).toBe(25);
  });

  // After a seek the element buffers from a keyframe a hair after the target.
  it("counts a range starting just past the position", () => {
    expect(bufferedAhead(ranges([30.1, 40]), 30)).toBeCloseTo(10);
  });

  it("is nothing in a hole", () => {
    expect(bufferedAhead(ranges([0, 10], [20, 50]), 15)).toBe(0);
  });
});

describe("progressPayload", () => {
  it("is the share played, and none before the duration is known", () => {
    expect(progressPayload(30, 120, 5)).toEqual({
      position: 30,
      duration: 120,
      progress: 0.25,
      cacheSeconds: 5,
    });
    expect(progressPayload(30, 0, 0).progress).toBe(0);
  });
});

const key = (overrides: Partial<Parameters<typeof playerKeyAction>[0]>) =>
  playerKeyAction(
    { key: " ", inTextField: false, overlayOpen: false, ...overrides },
    { forward: 30, rewind: 10 },
  );

describe("playerKeyAction", () => {
  it("plays and pauses on Space and K", () => {
    expect(key({ key: " " })).toEqual({ kind: "togglePlay" });
    expect(key({ key: "k" })).toEqual({ kind: "togglePlay" });
  });

  it("skips by the user's skip times", () => {
    expect(key({ key: "ArrowRight" })).toEqual({ kind: "seek", seconds: 30 });
    expect(key({ key: "ArrowLeft" })).toEqual({ kind: "seek", seconds: -10 });
  });

  it("fills the screen on F and mutes on M", () => {
    expect(key({ key: "F" })).toEqual({ kind: "fullscreen" });
    expect(key({ key: "m" })).toEqual({ kind: "mute" });
  });

  // A space typed in the subtitle search, or the arrows in an open menu.
  it("leaves text fields, menus and modified keys alone", () => {
    expect(key({ inTextField: true })).toBeNull();
    expect(key({ key: "ArrowLeft", overlayOpen: true })).toBeNull();
    expect(key({ key: "f", ctrlKey: true })).toBeNull();
    expect(key({ key: "Escape" })).toBeNull();
  });
});

describe("mediaControlAction", () => {
  const skip = { forward: 30, rewind: 10 };

  it("maps the system's media keys onto the player", () => {
    expect(mediaControlAction("toggle", skip)).toEqual({ kind: "toggle" });
    expect(mediaControlAction("stop", skip)).toEqual({ kind: "pause" });
    expect(mediaControlAction("seek-backward", skip)).toEqual({
      kind: "seekBy",
      seconds: -10,
    });
    expect(mediaControlAction("position:62.5", skip)).toEqual({
      kind: "seekTo",
      seconds: 62.5,
    });
  });

  it("ignores what it does not know", () => {
    expect(mediaControlAction("next", skip)).toBeNull();
    expect(mediaControlAction("position:x", skip)).toBeNull();
  });
});

describe("isHlsUrl", () => {
  it("knows a Jellyfin transcode playlist by its path", () => {
    expect(isHlsUrl("https://jf/videos/1/master.m3u8?ApiKey=x")).toBe(true);
    expect(isHlsUrl("https://jf/Videos/1/stream?static=true")).toBe(false);
    expect(isHlsUrl("/videos/1/main.M3U8")).toBe(true);
  });
});
