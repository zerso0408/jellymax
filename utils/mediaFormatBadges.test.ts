import type { MediaStream } from "@jellyfin/sdk/lib/generated-client/models";
import {
  audioFormatLabel,
  dynamicRangeLabel,
  mediaFormatBadges,
  resolutionLabel,
} from "./mediaFormatBadges";

describe("resolutionLabel", () => {
  test.each([
    [3840, 2160, "4K"],
    [3840, 1600, "4K"],
    [1920, 1080, "1080p"],
    // A scope film: its height alone would read as 720p.
    [1920, 800, "1080p"],
    [1280, 720, "720p"],
    [720, 576, "SD"],
  ])("%ix%i is %s", (Width, Height, label) => {
    expect(resolutionLabel({ Width, Height })).toBe(label);
  });

  test("says nothing without a size", () => {
    expect(resolutionLabel({})).toBeUndefined();
  });
});

describe("dynamicRangeLabel", () => {
  test.each([
    ["DOVIWithHDR10", "Dolby Vision"],
    ["DOVI", "Dolby Vision"],
    ["HDR10Plus", "HDR10+"],
    ["HDR10", "HDR10"],
    ["HLG", "HLG"],
  ] as const)("%s is %s", (VideoRangeType, label) => {
    expect(dynamicRangeLabel({ VideoRangeType })).toBe(label);
  });

  test("says nothing for SDR", () => {
    expect(
      dynamicRangeLabel({ VideoRangeType: "SDR", VideoRange: "SDR" }),
    ).toBeUndefined();
  });

  test("knows Dolby Vision from its version alone", () => {
    expect(dynamicRangeLabel({ DvVersionMajor: 1 })).toBe("Dolby Vision");
  });
});

describe("audioFormatLabel", () => {
  test("names Atmos and DTS:X from the profile", () => {
    expect(
      audioFormatLabel({ Profile: "Dolby TrueHD + Dolby Atmos", Channels: 8 }),
    ).toBe("Dolby Atmos");
    expect(
      audioFormatLabel({ Profile: "DTS-HD MA + DTS:X", Channels: 8 }),
    ).toBe("DTS:X");
  });

  test("falls back to the channel layout", () => {
    expect(audioFormatLabel({ Profile: "DTS", Channels: 6 })).toBe("5.1");
    expect(audioFormatLabel({ Channels: 8 })).toBe("7.1");
  });

  test("says nothing for stereo", () => {
    expect(audioFormatLabel({ Channels: 2 })).toBeUndefined();
  });
});

describe("mediaFormatBadges", () => {
  const streams: MediaStream[] = [
    {
      Type: "Video",
      Index: 0,
      Width: 3840,
      Height: 2160,
      VideoRangeType: "DOVIWithHDR10",
    },
    { Type: "Audio", Index: 1, Channels: 2, IsDefault: true },
    {
      Type: "Audio",
      Index: 2,
      Channels: 8,
      Profile: "Dolby TrueHD + Dolby Atmos",
    },
  ];

  test("describes the picked audio track", () => {
    expect(mediaFormatBadges(streams, 2)).toEqual([
      "4K",
      "Dolby Vision",
      "Dolby Atmos",
    ]);
  });

  test("falls back to the default audio track", () => {
    expect(mediaFormatBadges(streams)).toEqual(["4K", "Dolby Vision"]);
  });

  test("is empty without streams", () => {
    expect(mediaFormatBadges(undefined)).toEqual([]);
  });
});
