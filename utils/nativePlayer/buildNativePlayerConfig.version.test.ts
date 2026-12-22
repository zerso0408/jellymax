import type { Api } from "@jellyfin/sdk";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { Dimensions, PixelRatio } from "react-native";
import type { NativePlayerStrings } from "@/modules/mpv-player";
import { clearMmkv } from "@/test-utils/mmkv";
import { stubReactNative } from "@/test-utils/reactNative";
import type { Settings } from "@/utils/atoms/settings";
import { getStreamUrl } from "@/utils/jellyfin/media/getStreamUrl";
import { rememberPlayedVersion } from "@/utils/playedVersions";
import { buildNativePlayerConfig } from "./buildNativePlayerConfig";

jest.mock("@/utils/customHeaders", () =>
  jest.requireActual("@/test-utils/customHeaders").customHeadersModule(),
);
jest.mock("@/utils/jellyfin/media/getStreamUrl", () => ({
  getStreamUrl: jest.fn(async () => null),
}));
// Nothing is measured until the build asks for it, as on a cold start.
let mockMeasured: number | undefined;
let mockLink = 100_000_000;
jest.mock("@/utils/jellyfin/bitrateTest", () => ({
  detectBitrate: async () => {
    mockMeasured = mockLink;
    return mockLink;
  },
  lastDetection: () => ({ bitrate: mockMeasured }),
}));
jest.mock(
  "expo-file-system",
  () => jest.requireActual("@/test-utils/fileSystem").fileSystemModule,
);
jest.mock("@/modules/mpv-player/src/cast", () => ({
  isCastAvailable: () => false,
}));

const version = (
  id: string,
  width: number,
  height: number,
  bitrate: number,
  audio: number,
) => ({
  Id: id,
  Container: "mkv",
  Bitrate: bitrate,
  DefaultAudioStreamIndex: audio,
  MediaStreams: [
    {
      Type: "Video" as const,
      Index: 0,
      Codec: "h264",
      Width: width,
      Height: height,
      VideoRangeType: "SDR" as const,
    },
    { Type: "Audio" as const, Index: audio, Codec: "aac", Language: "eng" },
  ],
});
const movie: BaseItemDto = {
  Id: "hd",
  Type: "Movie",
  MediaSources: [
    version("hd", 1920, 1080, 8_000_000, 1),
    version("uhd", 3840, 2160, 40_000_000, 4),
  ],
};

/** What the server is asked for a play that names no more than `req` says. */
const askedFor = async (
  req: { mediaSourceId?: string } = {},
  item = movie,
  resumesVersion = true,
) => {
  jest.mocked(getStreamUrl).mockClear();
  await buildNativePlayerConfig({
    api: { basePath: "https://jellyfin.example", accessToken: "t" } as Api,
    userId: "user-1",
    settings: {
      playbackSpeedPerShow: {},
      playbackSpeedPerMedia: {},
    } as Settings,
    req: { itemId: "hd", offline: false, ...req },
    getDownloadedItemById: () => undefined,
    strings: {} as NativePlayerStrings,
    originalLabel: "Original",
    burnedInLabel: (subtitle: string) => subtitle,
    qualityLabel: (bitrate: { key: string }) => bitrate.key,
    item,
    serverVersion: "10.11.0",
    resumesVersion,
  });
  const { mediaSourceId, audioStreamIndex } =
    jest.mocked(getStreamUrl).mock.calls[0][0];
  return { mediaSourceId, audioStreamIndex };
};

beforeEach(() => {
  clearMmkv();
  mockMeasured = undefined;
  mockLink = 100_000_000;
  // An Apple TV on a 4K screen.
  stubReactNative({ OS: "ios", isTV: true });
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 1920, height: 1080, scale: 2, fontScale: 1 });
  jest.spyOn(PixelRatio, "get").mockReturnValue(2);
});
afterEach(() => jest.restoreAllMocks());

test("a play that names no version gets the one for the device, with its tracks", async () => {
  // Auto is measured before the choice, or the first play would be careful.
  expect(await askedFor()).toEqual({
    mediaSourceId: "uhd",
    audioStreamIndex: 4,
  });
  mockLink = 10_000_000;
  expect(await askedFor()).toEqual({
    mediaSourceId: "hd",
    audioStreamIndex: 1,
  });
});

test("a version that is named stays", async () => {
  expect((await askedFor({ mediaSourceId: "hd" })).mediaSourceId).toBe("hd");
});

test("resumes in the version played before, but not for a group", async () => {
  rememberPlayedVersion("hd", "hd");
  const started = {
    ...movie,
    UserData: { Key: "hd", PlaybackPositionTicks: 5 },
  };
  expect((await askedFor({}, started)).mediaSourceId).toBe("hd");
  expect((await askedFor({}, started, false)).mediaSourceId).toBe("uhd");
});

test("a channel's tuners are left to the server", async () => {
  const channel = { ...movie, Type: "TvChannel" as const };
  expect((await askedFor({}, channel)).mediaSourceId).toBeUndefined();
});
