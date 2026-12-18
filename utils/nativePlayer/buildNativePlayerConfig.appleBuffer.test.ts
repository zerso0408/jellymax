import type { TFunction } from "i18next";
import { Platform } from "react-native";
import { makeApi } from "@/test-utils/jellyfinApi";
import { stubReactNative } from "@/test-utils/reactNative";

// BitrateSelector is a React component module; only the BITRATES table matters.
jest.mock("@/components/BitrateSelector", () => ({
  BITRATES: [{ key: "Max", value: undefined }],
}));
// The api atoms read react-native-device-info (native at test time);
// settings.ts only reads the atoms.
jest.mock("@/utils/atoms/api", () => ({
  apiAtom: jest.requireActual("jotai").atom(null),
  userAtom: jest.requireActual("jotai").atom(null),
}));
// The log module reaches Sentry and MMKV, so it is stubbed with the surface
// settings.ts and what it imports actually call.
jest.mock("@/utils/log", () => ({
  writeToLog: () => undefined,
  logAndCaptureError: () => undefined,
  writeInfoLog: () => undefined,
  writeErrorLog: () => undefined,
  writeDebugLog: () => undefined,
  readFromLog: () => [],
  useLog: () => ({ logs: [], clearLogs: () => undefined }),
  LogProvider: ({ children }: { children: unknown }) => children,
  default: jest.requireActual("jotai").atom([]),
}));
// The custom-header barrel touches MMKV and SecureStore; the shared double
// keeps the pure helpers real.
// Auto, the default quality, measures the server through NetInfo, which has
// no native module here; these specs are not about the quality, so the
// measure finds nothing and the stream is asked for as under Max.
jest.mock("@/utils/jellyfin/bitrateTest", () => ({
  detectBitrate: async () => undefined,
}));
jest.mock("@/utils/customHeaders", () =>
  jest.requireActual("@/test-utils/customHeaders").customHeadersModule(),
);

// The sidecar pass reaches expo-file-system (its own spec); here only
// whether the builder asks for it, and for which subtitle, matters.
jest.mock("./externalSubtitles", () => ({
  linkCachedSubtitleDeliveryUrls: jest.fn(() => ({})),
}));
// An iPhone: one buffer length for both of its engines.
stubReactNative({ OS: "ios" });
// AetherEngine needs iOS 17.4.
Object.defineProperty(Platform, "Version", {
  value: "18.2",
  configurable: true,
});

// Required after the platform is set, not imported: settings.ts reads
// Platform once, when the module is evaluated.
const { buildNativePlayerConfig } =
  require("./buildNativePlayerConfig") as typeof import("./buildNativePlayerConfig");
const { buildNativePlayerStrings } =
  require("./buildNativePlayerConfig") as typeof import("./buildNativePlayerConfig");
const { defaultValues } =
  require("@/utils/atoms/settings") as typeof import("@/utils/atoms/settings");
const strings = buildNativePlayerStrings(
  ((key: string) => key) as unknown as TFunction,
);

const item = { Id: "item-1", Type: "Movie", Name: "A Movie" };

const mediaSource = {
  Id: "ms-1",
  Name: "Direct",
  Path: "/media/movie.mp4",
  Protocol: "File",
  Container: "mp4",
  MediaStreams: [{ Type: "Video", Index: 0, Width: 1920, Height: 1080 }],
};

const makeConfiguredApi = () => {
  const api = makeApi();
  // The SDK's getItem routes to /Items/{id} with the userId as a query.
  api.mock.onGet(/\/Items\/item-1\?userId=user-1$/).reply(200, item);
  api.mock
    .onPost(/\/Items\/item-1\/PlaybackInfo$/)
    .reply(200, { PlaySessionId: "session-1", MediaSources: [mediaSource] });
  return api;
};

const build = (settings: Partial<typeof defaultValues>) =>
  buildNativePlayerConfig({
    api: makeConfiguredApi(),
    userId: "user-1",
    settings: { ...defaultValues, ...settings },
    req: { itemId: "item-1", offline: false },
    getDownloadedItemById: () => undefined,
    strings,
    originalLabel: "Original",
    burnedInLabel: (subtitle: string) => subtitle,
    qualityLabel: (bitrate: { key: string }) => bitrate.key,
  });

describe("the buffer length on an Apple device", () => {
  test("is five minutes for AetherEngine by default", async () => {
    const result = await build({});

    expect(result?.config.engine).toBe("aether");
    expect(result?.config.stream.bufferSeconds).toBe(300);
  });

  test("follows the setting", async () => {
    const result = await build({ bufferMinutes: 2 });

    expect(result?.config.stream.bufferSeconds).toBe(120);
  });

  // mpv takes over what AetherEngine cannot play, with the same config.
  test("reaches mpv as well when it has to take over", async () => {
    const result = await build({ bufferMinutes: 2 });

    expect(result?.config.stream.cacheConfig?.cacheSeconds).toBe(120);
  });

  test("reaches mpv when it is the engine picked", async () => {
    const result = await build({
      bufferMinutes: 3,
      appleVideoEngine: "mpv",
    });

    expect(result?.config.engine).toBe("mpv");
    expect(result?.config.stream.cacheConfig?.cacheSeconds).toBe(180);
    expect(result?.config.stream.bufferSeconds).toBeUndefined();
  });

  test("is left out for a download, which is on the disk already", async () => {
    const result = await buildNativePlayerConfig({
      api: makeConfiguredApi(),
      userId: "user-1",
      settings: defaultValues,
      req: { itemId: "item-1", offline: true },
      getDownloadedItemById: () =>
        ({
          item,
          videoFilePath: "file:///downloads/movie.mp4",
          mediaSource,
          userData: {},
        }) as never,
      strings,
      originalLabel: "Original",
      burnedInLabel: (subtitle: string) => subtitle,
      qualityLabel: (bitrate: { key: string }) => bitrate.key,
    });

    expect(result?.config.engine).toBe("aether");
    expect(result?.config.stream.bufferSeconds).toBeUndefined();
  });
});
