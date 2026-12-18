jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: () => null,
}));
jest.mock("@/utils/atoms/api", () => ({
  apiAtom: jest.requireActual("jotai").atom(null),
  userAtom: jest.requireActual("jotai").atom(null),
}));

// settings.ts reads the platform once, when it is evaluated: each case loads it afresh, with
// the platform stubbed in the same isolated registry it reads react-native from.
const loadSettings = (os: "ios" | "android", version: string, isTV = false) => {
  let settings!: typeof import("./settings");
  jest.isolateModules(() => {
    const { stubReactNative } =
      require("@/test-utils/reactNative") as typeof import("@/test-utils/reactNative");
    stubReactNative({ OS: os, isTV });
    const { Platform } =
      require("react-native") as typeof import("react-native");
    Object.defineProperty(Platform, "Version", {
      value: version,
      configurable: true,
    });
    settings = require("./settings");
  });
  return settings;
};

describe("isOsVersionAtLeast", () => {
  const { isOsVersionAtLeast } = loadSettings("ios", "18.0");
  test.each([
    ["17.4", true],
    ["17.4.1", true],
    ["17.3", false],
    ["16.7", false],
    ["18", true],
    ["26.1", true],
    [17, false],
  ] as const)("%s against 17.4 is %s", (version, expected) => {
    expect(isOsVersionAtLeast(version, 17, 4)).toBe(expected);
  });
});

describe("the engine the native player decodes with on Apple devices", () => {
  test("an iPhone on 17.4 or later plays with AetherEngine by default", () => {
    const { getActivePlayerType } = loadSettings("ios", "18.2");
    expect(getActivePlayerType({})).toBe("aether");
  });

  test("the user can pick mpv instead", () => {
    const { getActivePlayerType } = loadSettings("ios", "18.2");
    expect(getActivePlayerType({ appleVideoEngine: "mpv" })).toBe("mpv");
  });

  test("the classic player keeps mpv, its view is mpv's", () => {
    const { getActivePlayerType, VideoPlayer } = loadSettings("ios", "18.2");
    expect(getActivePlayerType({ videoPlayer: VideoPlayer.MPV })).toBe("mpv");
  });

  test("below 17.4 AetherEngine cannot run and mpv plays", () => {
    const { getActivePlayerType, isAetherEngineSupported } = loadSettings(
      "ios",
      "17.3",
    );
    expect(isAetherEngineSupported).toBe(false);
    expect(getActivePlayerType({})).toBe("mpv");
  });

  test("an Apple TV with the native player plays with AetherEngine", () => {
    const { getActivePlayerType } = loadSettings("ios", "26.0", true);
    expect(getActivePlayerType({})).toBe("aether");
    expect(getActivePlayerType({ nativeVideoPlayerTV: false })).toBe("mpv");
  });

  test("Android never names AetherEngine", () => {
    const { getActivePlayerType, isAetherEngineSupported } = loadSettings(
      "android",
      "35",
    );
    expect(isAetherEngineSupported).toBe(false);
    expect(getActivePlayerType({ appleVideoEngine: "aether" })).toBe("mpv");
  });
});
