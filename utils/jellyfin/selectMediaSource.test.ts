import type {
  MediaSourceInfo,
  MediaStream,
} from "@jellyfin/sdk/lib/generated-client/models";
import { generateBrowserDeviceProfile } from "@/utils/profiles/browser";
import { generateDeviceProfile } from "@/utils/profiles/native";
import { selectMediaSource, type VersionConditions } from "./selectMediaSource";

const HOUR = 60 * 60 * 10_000_000;

const version = (
  id: string,
  video: Partial<MediaStream>,
  extra: Partial<MediaSourceInfo> & { audio?: string } = {},
): MediaSourceInfo => {
  const { audio = "aac", ...source } = extra;
  return {
    Id: id,
    Container: "mp4",
    RunTimeTicks: 2 * HOUR,
    DefaultAudioStreamIndex: 1,
    MediaStreams: [
      {
        Type: "Video",
        Index: 0,
        Codec: "h264",
        VideoRangeType: "SDR",
        ...video,
      },
      { Type: "Audio", Index: 1, Codec: audio },
    ],
    ...source,
  };
};

const HD = { Width: 1920, Height: 804 };
const UHD = { Width: 3840, Height: 1604 };

const uhd = version(
  "4k",
  { ...UHD, Codec: "hevc", VideoRangeType: "DOVIWithHDR10", Level: 153 },
  { Container: "mkv", Bitrate: 35_000_000, audio: "truehd" },
);
const hd = version("1080p", HD, { Container: "mkv", Bitrate: 8_000_000 });
const sd = version(
  "720p",
  { Width: 1280, Height: 536 },
  { Container: "mkv", Bitrate: 3_000_000 },
);

// The desktop app plays through mpv, with the profile it has on Android.
const desktop = (
  patch: Partial<VersionConditions> = {},
): VersionConditions => ({
  profile: generateDeviceProfile({ platform: "android", player: "mpv" }),
  screen: { width: 3840, height: 2160 },
  hdrScreen: true,
  maxBitrate: 140_000_000,
  ...patch,
});
const browser = (
  support: Partial<Parameters<typeof generateBrowserDeviceProfile>[0]> = {},
  patch: Partial<VersionConditions> = {},
): VersionConditions =>
  desktop({
    profile: generateBrowserDeviceProfile({
      hevc: true,
      vp9: true,
      av1: true,
      dolbyAudio: false,
      nativeHls: false,
      ...support,
    }),
    ...patch,
  });

const pick = (
  sources: MediaSourceInfo[],
  conditions: VersionConditions,
  itemId?: string,
) => selectMediaSource(sources, conditions, itemId)?.Id;

describe("a version that plays without being converted", () => {
  test("is the 4K one on a 4K screen with a fast connection", () => {
    expect(pick([hd, uhd], desktop())).toBe("4k");
    expect(pick([uhd, hd], desktop())).toBe("4k");
  });

  test("is the 1080p one on a 1080p screen, whatever the server lists first", () => {
    const screen = { width: 1920, height: 1080 };
    expect(pick([uhd, hd], desktop({ screen, hdrScreen: false }))).toBe(
      "1080p",
    );
  });

  // 1920x1200 is a little taller than 1080p, not a reason for four times the pixels.
  test("is the 1080p one on a 1920x1200 laptop, the 4K one on a 1440p screen", () => {
    const on = (width: number, height: number) =>
      desktop({ screen: { width, height }, hdrScreen: false });
    expect(pick([uhd, hd], on(1920, 1200))).toBe("1080p");
    expect(pick([hd, uhd], on(2560, 1440))).toBe("4k");
  });

  test("is the largest one the connection carries", () => {
    expect(pick([uhd, hd, sd], desktop({ maxBitrate: 10_000_000 }))).toBe(
      "1080p",
    );
    expect(pick([uhd, hd, sd], desktop({ maxBitrate: 4_000_000 }))).toBe(
      "720p",
    );
  });

  test("is the HDR one on an HDR screen and the SDR one on another", () => {
    const sdr = version("sdr", UHD, { Bitrate: 30_000_000 });
    expect(pick([sdr, uhd], desktop())).toBe("4k");
    expect(pick([uhd, sdr], desktop({ hdrScreen: false }))).toBe("sdr");
  });

  test("is preferred to a larger one whose codec the browser lacks", () => {
    const hevc = version("hevc", { ...UHD, Codec: "hevc" });
    const h264 = version("h264", HD);
    expect(pick([hevc, h264], browser({ hevc: false }))).toBe("h264");
    expect(pick([h264, hevc], browser())).toBe("hevc");
  });

  test("is the better encoded of two equally large ones", () => {
    const small = version("small", HD, { Bitrate: 2_000_000 });
    const good = version("good", HD, { Bitrate: 9_000_000 });
    expect(pick([small, good], desktop())).toBe("good");
  });

  test("counts any screen when its size is not known", () => {
    expect(pick([hd, uhd], desktop({ screen: undefined }))).toBe("4k");
  });
});

describe("when the server has to work", () => {
  // Matroska never plays as the file in a browser: its picture can be sent on
  // as it is only where the stream may carry its codec.
  test("keeps the picture of one version rather than converting another", () => {
    expect(pick([uhd, hd], browser())).toBe("1080p");
  });

  test("converts the smaller SDR version rather than the 4K HDR one", () => {
    const hevcHd = version(
      "hevc-1080p",
      { ...HD, Codec: "hevc" },
      { Container: "mkv", Bitrate: 2_600_000 },
    );
    expect(pick([uhd, hevcHd], browser())).toBe("hevc-1080p");
  });

  test("converts from 1080p when no version fits the connection", () => {
    expect(pick([uhd, hd, sd], desktop({ maxBitrate: 1_000_000 }))).toBe(
      "1080p",
    );
  });

  test("converts from 4K when the other version is smaller than 1080p", () => {
    expect(pick([sd, uhd], desktop({ maxBitrate: 1_000_000 }))).toBe("4k");
  });
});

describe("what it leaves alone", () => {
  test("another cut of the film, which is not a matter of quality", () => {
    const extended = { ...uhd, Id: "extended", RunTimeTicks: 3 * HOUR };
    expect(pick([hd, extended], desktop())).toBe("1080p");
    // The item's own version counts as the main one, wherever it is listed.
    expect(pick([extended, hd], desktop(), "1080p")).toBe("1080p");
  });

  test("a 3D version", () => {
    const threeD: MediaSourceInfo = {
      ...uhd,
      Id: "3d",
      Video3DFormat: "FullSideBySide",
    };
    expect(pick([hd, threeD], desktop())).toBe("1080p");
  });

  test("the server's order, between equals and where it says nothing of them", () => {
    expect(pick([{ Id: "a" }, { Id: "b" }], desktop())).toBe("a");
    expect(
      pick(
        [
          { ...hd, Id: "a" },
          { ...hd, Id: "b" },
        ],
        desktop(),
      ),
    ).toBe("a");
  });

  test("an item without versions", () => {
    expect(selectMediaSource([], desktop())).toBeUndefined();
    expect(selectMediaSource(undefined, desktop())).toBeUndefined();
  });
});
