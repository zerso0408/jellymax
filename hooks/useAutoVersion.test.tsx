import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { Dimensions, PixelRatio } from "react-native";
import { MAX_BITRATE_VALUE } from "@/constants/Bitrate";
import { NO_REMOTE_TARGET } from "@/modules/mpv-player/src/cast/Cast.types";
import {
  type CastDoubleState,
  createCastDoubleState,
  setCastSession,
} from "@/test-utils/cast";
import { clearMmkv } from "@/test-utils/mmkv";
import { createPerfWrapper } from "@/test-utils/queryWrapper";
import { stubReactNative } from "@/test-utils/reactNative";
import type { Settings } from "@/utils/atoms/settings";
import { AUTO_BITRATE } from "@/utils/bitrate";
import { autoMediaSource } from "@/utils/jellyfin/autoVersion";
import { rememberPlayedVersion } from "@/utils/playedVersions";
import { useAutoVersion } from "./useAutoVersion";

jest.mock(
  "@/utils/atoms/api",
  () => jest.requireActual("@/test-utils/jellyfinProvider").apiAtomsModule,
);

// The speed test is a download; here only what it measured counts.
let mockMeasured: number | undefined;
let mockFinishMeasure: (bitrate: number) => void = () => {};
jest.mock("@/utils/jellyfin/bitrateTest", () => ({
  lastDetection: () => ({ bitrate: mockMeasured }),
  onDetectionChanged: () => () => {},
  detectBitrate: () =>
    new Promise<number>((resolve) => {
      mockFinishMeasure = (bitrate) => {
        mockMeasured = bitrate;
        resolve(bitrate);
      };
    }),
}));

let mockCast: CastDoubleState = createCastDoubleState();
jest.mock("@/modules/mpv-player/src/cast/CastModule", () => ({
  __esModule: true,
  CastNative: require("@/test-utils/cast").castDoubleModule(() => mockCast),
}));
// The display is asked natively; an older binary has no such function.
let mockDisplay: { width?: number; height?: number; hdr?: boolean } | undefined;
jest.mock("expo", () => ({
  ...jest.requireActual("expo"),
  requireOptionalNativeModule: (name: string) =>
    name === "MpvPlayer"
      ? { displayCapabilities: mockDisplay && (() => mockDisplay) }
      : null,
}));

let mockServerVersion = "12.4.0";
jest.mock("@/hooks/useServerVersion", () => ({
  useServerVersion: () => mockServerVersion,
}));
let mockVersions: Record<string, BaseItemDto> = {};
jest.mock("@/utils/jellyfin/user-library/getUserItemData", () => ({
  getUserItemData: async ({ itemId }: { itemId: string }) =>
    mockVersions[itemId] ?? { Id: itemId },
}));

const video = (width: number, height: number) => [
  {
    Type: "Video" as const,
    Codec: "h264",
    Width: width,
    Height: height,
    VideoRangeType: "SDR" as const,
  },
];
const movie = (positionTicks = 0): BaseItemDto => ({
  Id: "hd",
  Type: "Movie",
  UserData: {
    Key: "hd",
    PlaybackPositionTicks: positionTicks,
    LastPlayedDate: "2026-12-01T20:00:00Z",
  },
  MediaSources: [
    {
      Id: "hd",
      Container: "mp4",
      Bitrate: 8_000_000,
      MediaStreams: video(1920, 1080),
    },
    {
      Id: "uhd",
      Container: "mp4",
      Bitrate: 40_000_000,
      MediaStreams: video(3840, 2160),
    },
  ],
});
const settings = { defaultBitrate: AUTO_BITRATE } as Settings;

const choose = async (
  item: BaseItemDto,
  options: Partial<Parameters<typeof useAutoVersion>[2]> = {},
  used: Settings = settings,
) => {
  const { Wrapper } = createPerfWrapper();
  const hook = await renderHook(
    () => useAutoVersion(item, used, { offline: false, ...options }),
    { wrapper: Wrapper },
  );
  await waitFor(() => expect(hook.result.current.isPending).toBe(false));
  return () => hook.result.current.mediaSource?.Id;
};

const original = Object.getOwnPropertyDescriptor(globalThis.window, "screen");
beforeEach(() => {
  clearMmkv();
  stubReactNative({ OS: "web" });
  Object.defineProperty(globalThis.window, "screen", {
    value: { width: 3840, height: 2160 },
    configurable: true,
  });
  mockMeasured = undefined;
  mockDisplay = undefined;
  mockCast = createCastDoubleState();
  mockServerVersion = "12.4.0";
  mockVersions = {};
});
afterEach(() => {
  if (original) Object.defineProperty(globalThis.window, "screen", original);
  else Reflect.deleteProperty(globalThis.window, "screen");
});

test("is careful until the connection is measured, then takes what it carries", async () => {
  const chosen = await choose(movie());
  expect(chosen()).toBe("hd");
  await act(async () => mockFinishMeasure(100_000_000));
  expect(chosen()).toBe("uhd");
});

test("goes by the quality that is set, over what the connection carries", async () => {
  mockMeasured = 100_000_000;
  expect((await choose(movie(), { quality: 10_000_000 }))()).toBe("hd");
  mockMeasured = 1_000_000;
  expect((await choose(movie(), { quality: MAX_BITRATE_VALUE }))()).toBe("uhd");
});

test("counts the pixels the screen has, not the scaled ones", async () => {
  Object.defineProperty(globalThis.window, "screen", {
    value: { width: 1920, height: 1080 },
    configurable: true,
  });
  mockMeasured = 100_000_000;
  expect((await choose(movie()))()).toBe("hd");
  const ratio = globalThis.window.devicePixelRatio;
  globalThis.window.devicePixelRatio = 2;
  try {
    expect((await choose(movie()))()).toBe("uhd");
  } finally {
    globalThis.window.devicePixelRatio = ratio;
  }
});

test("resumes in the version being watched, each with its own resume point", async () => {
  mockMeasured = 100_000_000;
  expect((await choose(movie(500)))()).toBe("hd");

  mockMeasured = 10_000_000;
  mockVersions.uhd = {
    Id: "uhd",
    UserData: {
      Key: "uhd",
      PlaybackPositionTicks: 900,
      LastPlayedDate: "2026-12-05T20:00:00Z",
    },
  };
  expect((await choose(movie()))()).toBe("uhd");
  // Both started: the one watched last.
  expect((await choose(movie(500)))()).toBe("uhd");
});

test("resumes in the version this device last played on a server without them", async () => {
  mockServerVersion = "10.11.0";
  mockMeasured = 10_000_000;
  rememberPlayedVersion("hd", "uhd");
  expect((await choose(movie(500)))()).toBe("uhd");
  // Watched to the end: chosen anew.
  expect((await choose(movie()))()).toBe("hd");
});

test("follows a group's position without taking it for a resume point", () => {
  mockMeasured = 100_000_000;
  const { api } = { api: {} as never };
  const context = { api, settings, serverVersion: "12.4.0" };
  expect(autoMediaSource(movie(500), context)?.Id).toBe("hd");
  expect(autoMediaSource(movie(500), { ...context, resumes: false })?.Id).toBe(
    "uhd",
  );
});

test("chooses nothing offline, for a single version, and among a channel's tuners", async () => {
  mockMeasured = 100_000_000;
  expect((await choose(movie(), { offline: true }))()).toBeUndefined();
  const single = movie();
  single.MediaSources = single.MediaSources?.slice(0, 1);
  expect((await choose(single))()).toBeUndefined();
  expect((await choose({ ...movie(), Type: "TvChannel" }))()).toBeUndefined();
});

describe("on phones, tablets and TV", () => {
  const screenOf = (width: number, height: number, scale: number) => {
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width, height, scale, fontScale: 1 });
    jest.spyOn(PixelRatio, "get").mockReturnValue(scale);
  };
  beforeEach(() => {
    mockMeasured = 100_000_000;
  });
  afterEach(() => jest.restoreAllMocks());

  test("a phone takes 1080p, however many lines it has, a large tablet 4K", async () => {
    stubReactNative({ OS: "android" });
    screenOf(480, 1040, 3);
    expect((await choose(movie()))()).toBe("hd");
    stubReactNative({ OS: "ios" });
    screenOf(1032, 1376, 2);
    expect((await choose(movie()))()).toBe("uhd");
  });

  test("an Apple TV goes by the resolution it puts out", async () => {
    stubReactNative({ OS: "ios", isTV: true });
    screenOf(1920, 1080, 2);
    expect((await choose(movie()))()).toBe("uhd");
    screenOf(1920, 1080, 1);
    expect((await choose(movie()))()).toBe("hd");
  });

  test("an Android TV goes by its panel, not by the 1080p the app is drawn in", async () => {
    stubReactNative({ OS: "android", isTV: true });
    screenOf(960, 540, 2);
    mockDisplay = { width: 3840, height: 2160, hdr: true };
    expect((await choose(movie()))()).toBe("uhd");
    mockDisplay = { width: 1920, height: 1080, hdr: false };
    expect((await choose(movie()))()).toBe("hd");
    // An older binary cannot tell: the panel is not taken for a 1080p one.
    mockDisplay = undefined;
    expect((await choose(movie()))()).toBe("uhd");
  });
});

describe("with a TV connected", () => {
  const connect = (modelName: string) => {
    mockCast.remoteTarget = {
      ...NO_REMOTE_TARGET,
      state: "connected",
      target: {
        kind: "cast",
        id: "tv",
        name: "TV",
        capabilities: { volume: true },
      },
    };
    setCastSession(mockCast, "session-1");
    if (mockCast.session?.device) {
      mockCast.session.device.modelName = modelName;
    }
  };
  beforeEach(() => {
    mockMeasured = 100_000_000;
    stubReactNative({ OS: "android" });
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width: 480, height: 1040, scale: 3, fontScale: 1 });
  });
  afterEach(() => jest.restoreAllMocks());

  test("chooses for the TV, not for the phone's screen", async () => {
    connect("BRAVIA 4K");
    expect((await choose(movie()))()).toBe("uhd");
    connect("Chromecast");
    expect((await choose(movie()))()).toBe("hd");
  });

  test("goes by the TV's quality, not by the phone's", async () => {
    connect("BRAVIA 4K");
    expect((await choose(movie(), { quality: 4_000_000 }))()).toBe("uhd");
    const remote = {
      ...settings,
      remotePlaybackQuality: {
        byKind: { cast: "8 Mb/s" },
        byTarget: {},
        known: [],
      },
    } as Settings;
    expect((await choose(movie(), {}, remote))()).toBe("hd");
  });
});
