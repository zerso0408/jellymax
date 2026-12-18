import { Platform } from "react-native";
import {
  APPLE_BUFFER_MINUTES,
  APPLE_MPV_BUFFER_BACK_MB,
  APPLE_MPV_BUFFER_MB,
} from "@/constants/Playback";
import type { MpvCacheMode, Settings } from "@/utils/atoms/settings";

/** How far ahead a player reads on Apple devices, whichever engine it has. */
export const appleBufferSeconds = (
  settings: Partial<Pick<Settings, "bufferMinutes">>,
): number => (settings.bufferMinutes ?? APPLE_BUFFER_MINUTES.default) * 60;

/**
 * mpv's buffer. On Apple devices it follows the one buffer length that
 * AetherEngine has too, within a fixed amount of memory; elsewhere it has
 * settings of its own.
 */
export const mpvCacheConfig = (
  settings: Partial<
    Pick<
      Settings,
      | "bufferMinutes"
      | "mpvCacheEnabled"
      | "mpvCacheSeconds"
      | "mpvDemuxerMaxBytes"
      | "mpvDemuxerMaxBackBytes"
    >
  >,
): {
  enabled?: MpvCacheMode;
  cacheSeconds?: number;
  maxBytes?: number;
  maxBackBytes?: number;
} =>
  Platform.OS === "ios"
    ? {
        enabled: "auto",
        cacheSeconds: appleBufferSeconds(settings),
        maxBytes: APPLE_MPV_BUFFER_MB,
        maxBackBytes: APPLE_MPV_BUFFER_BACK_MB,
      }
    : {
        enabled: settings.mpvCacheEnabled,
        cacheSeconds: settings.mpvCacheSeconds,
        maxBytes: settings.mpvDemuxerMaxBytes,
        maxBackBytes: settings.mpvDemuxerMaxBackBytes,
      };
