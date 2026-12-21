import type { CodecProfile } from "@jellyfin/sdk/lib/generated-client/models";
import { stubReactNative } from "@/test-utils/reactNative";

stubReactNative();
jest.mock(
  "expo",
  () => jest.requireActual("@/test-utils/stubModules").expoWithoutNativeModule,
);

import { generateDeviceProfile } from "./native";

describe("generateDeviceProfile", () => {
  test("video transcoding profile offers hevc alongside h264", () => {
    const profile = generateDeviceProfile({
      audioMode: "auto",
      supportsAv1Transcode: false,
    });

    const video = profile.TranscodingProfiles?.find((p) => p.Type === "Video");

    // The codec list must be comma-separated WITHOUT spaces: the server
    // splits on "," without trimming, so " hevc" never matches "hevc" and
    // HEVC would be silently dropped from transcode negotiation.
    expect(video).toEqual({
      Type: "Video",
      Context: "Streaming",
      Protocol: "hls",
      Container: "ts",
      VideoCodec: "h264,hevc",
      AudioCodec: "aac,mp3,ac3,dts",
      MaxAudioChannels: "6",
    });
  });
  // Older anime encodes in HEVC often declare a level above 5.1 at 1080p;
  // a cap at 5.1 (153) had the server transcode them, slow to start and
  // out of sync (Hunter x Hunter films, 2026-12).
  test.each([
    ["ios", "mpv"],
    ["ios", "aether"],
    ["android", "mpv"],
  ] as const)("%s %s direct plays HEVC up to level 6.2", (platform, player) => {
    const profiles: CodecProfile[] =
      generateDeviceProfile({ platform, player }).CodecProfiles ?? [];
    const hevc = profiles.find((p) => p.Codec === "hevc,h265");
    expect(hevc?.Conditions?.find((c) => c.Property === "VideoLevel")).toEqual({
      Condition: "LessThanEqual",
      Property: "VideoLevel",
      Value: "186",
      IsRequired: false,
    });
  });
  test.each(["ios", "android"] as const)(
    "%s MPV offers AV1 with MP4 segments when supported",
    (platform) => {
      const video = generateDeviceProfile({
        platform,
        supportsAv1Transcode: true,
      }).TranscodingProfiles.find((p) => p.Type === "Video");
      expect(video?.VideoCodec).toBe("av1,h264,hevc");
      expect(video?.Container).toBe("mp4");
    },
  );
  test("android MPV keeps AV1 direct play but not AV1 transcodes without a hardware decoder", () => {
    const profile = generateDeviceProfile({
      platform: "android",
      supportsAv1: true,
      supportsAv1Transcode: false,
    });
    const direct = profile.DirectPlayProfiles.find((p) => p.Type === "Video");
    const video = profile.TranscodingProfiles.find((p) => p.Type === "Video");
    expect(direct?.VideoCodec?.split(",")).toContain("av1");
    expect(video?.VideoCodec).toBe("h264,hevc");
    expect(video?.Container).toBe("ts");
  });

  // Jellyfin 12 ignores the entry, but on 10.11 it is the only thing that
  // lets a Live TV channel served as an HLS manifest direct play. Drop it
  // once 10.11 is no longer supported, not before.
  test("MPV still lists hls as a direct play container for Jellyfin 10.11", () => {
    const direct = generateDeviceProfile({
      supportsAv1Transcode: false,
    }).DirectPlayProfiles.find((p) => p.Type === "Video");

    expect(direct?.Container?.split(",")).toContain("hls");
  });

  test("only AetherEngine's profile lets Dolby Vision play directly", () => {
    const blocksDovi = (player: "mpv" | "aether") =>
      generateDeviceProfile({ player, supportsAv1Transcode: false })
        .CodecProfiles?.flatMap((codec) =>
          "Conditions" in codec ? (codec.Conditions ?? []) : [],
        )
        .some(
          (condition) =>
            condition.Property === "VideoRangeType" &&
            condition.Value === "DOVI",
        );
    expect(blocksDovi("mpv")).toBe(true);
    expect(blocksDovi("aether")).toBe(false);
  });
});
