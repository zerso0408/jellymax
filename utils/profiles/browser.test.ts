import { Platform } from "react-native";
import {
  type BrowserMediaSupport,
  generateBrowserDeviceProfile,
} from "./browser";
import { generateDeviceProfile } from "./native";

const chrome: BrowserMediaSupport = {
  hevc: false,
  vp9: true,
  av1: true,
  dolbyAudio: false,
  nativeHls: false,
};

const directVideo = (support: BrowserMediaSupport) =>
  generateBrowserDeviceProfile(support).DirectPlayProfiles?.find(
    (profile) => profile.Type === "Video" && profile.Container?.includes("mp4"),
  );

describe("generateBrowserDeviceProfile", () => {
  it("direct plays what the browser decodes, nothing more", () => {
    const video = directVideo(chrome);
    expect(video?.VideoCodec).toBe("h264,vp9,av1");
    expect(video?.AudioCodec).toBe("aac,mp3,opus,flac");
    // Matroska and the surround codecs Chrome has no decoder for.
    expect(video?.Container).not.toContain("mkv");
  });

  // Edge on Windows decodes HEVC and Dolby audio in hardware.
  it("adds HEVC and Dolby audio where the browser has them", () => {
    const video = directVideo({ ...chrome, hevc: true, dolbyAudio: true });
    expect(video?.VideoCodec).toContain("hevc");
    expect(video?.AudioCodec).toContain("eac3");
  });

  it("asks for everything else as H.264 over HLS", () => {
    const transcode =
      generateBrowserDeviceProfile(chrome).TranscodingProfiles?.[0];
    expect(transcode).toMatchObject({
      Protocol: "hls",
      Container: "ts",
      VideoCodec: "h264",
      AudioCodec: "aac,mp3",
    });
  });

  // A video element shows WebVTT only: text comes as a converted file, images
  // burned in.
  it("takes text subtitles as files and burns image ones in", () => {
    const subtitles =
      generateBrowserDeviceProfile(chrome).SubtitleProfiles ?? [];
    expect(subtitles).toContainEqual({ Format: "srt", Method: "External" });
    expect(subtitles).toContainEqual({ Format: "ass", Method: "External" });
    expect(subtitles).toContainEqual({ Format: "pgssub", Method: "Encode" });
    expect(subtitles.some((s) => s.Method === "Embed")).toBe(false);
  });
});

const globals = globalThis as unknown as {
  window?: Record<string, unknown>;
};
const hadWindow = globals.window !== undefined;

describe("generateDeviceProfile on the web", () => {
  beforeEach(() => jest.replaceProperty(Platform, "OS", "web"));
  afterEach(() => {
    jest.restoreAllMocks();
    if (hadWindow) delete globals.window?.__TAURI_INTERNALS__;
    else delete globals.window;
  });

  it("describes the browser in a tab", () => {
    expect(generateDeviceProfile().Name).toBe("1. Browser");
  });

  // The desktop app plays through mpv, which decodes what it does on Android.
  it("describes mpv in the desktop app", () => {
    globals.window ??= {};
    globals.window.__TAURI_INTERNALS__ = {};
    expect(generateDeviceProfile().Name).toBe("1. MPV");
  });
});
