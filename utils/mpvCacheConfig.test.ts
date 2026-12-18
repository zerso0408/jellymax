import { Platform } from "react-native";
import {
  APPLE_MPV_BUFFER_BACK_MB,
  APPLE_MPV_BUFFER_MB,
} from "@/constants/Playback";
import { mpvCacheConfig } from "./mpvCacheConfig";

const settings = {
  bufferMinutes: 4,
  mpvCacheEnabled: "no" as const,
  mpvCacheSeconds: 45,
  mpvDemuxerMaxBytes: 200,
  mpvDemuxerMaxBackBytes: 40,
};

describe("mpvCacheConfig", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // The mpv knobs have no row on Apple devices any more, so a value stored
  // by an earlier version must not go on steering the player unseen.
  it("takes the shared length on Apple devices, not the stored mpv values", () => {
    jest.replaceProperty(Platform, "OS", "ios");

    expect(mpvCacheConfig(settings)).toEqual({
      enabled: "auto",
      cacheSeconds: 240,
      maxBytes: APPLE_MPV_BUFFER_MB,
      maxBackBytes: APPLE_MPV_BUFFER_BACK_MB,
    });
  });

  it("falls back to five minutes", () => {
    jest.replaceProperty(Platform, "OS", "ios");

    expect(mpvCacheConfig({}).cacheSeconds).toBe(300);
  });

  it("keeps mpv's own settings on Android", () => {
    jest.replaceProperty(Platform, "OS", "android");

    expect(mpvCacheConfig(settings)).toEqual({
      enabled: "no",
      cacheSeconds: 45,
      maxBytes: 200,
      maxBackBytes: 40,
    });
  });
});
