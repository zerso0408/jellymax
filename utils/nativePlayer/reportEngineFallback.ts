import * as Sentry from "@sentry/react-native";
import type { NativePlayerEngineFallback } from "@/modules/mpv-player/src/NativePlayerPresentation.types";
import { writeToLog } from "@/utils/log";

/** What the app knows about the stream beside what the engine reported. */
export type EngineFallbackContext = {
  playMethod?: string;
  container?: string | null;
  videoRangeType?: string | null;
  itemType?: string | null;
  offline?: boolean;
};

/**
 * AetherEngine gave an item up and mpv plays it: a line in the local log, and a Sentry
 * event grouped by failure kind and codec, so one broken format is one issue however
 * often it is played. Nothing here names the server, the item or the URL.
 */
export const reportEngineFallback = (
  fallback: NativePlayerEngineFallback,
  context: EngineFallbackContext = {},
) => {
  const details = {
    kind: fallback.kind,
    message: fallback.message,
    route: fallback.route,
    videoCodec: fallback.videoCodec,
    container: fallback.container ?? context.container ?? undefined,
    videoFormat: fallback.videoFormat,
    videoRangeType: context.videoRangeType ?? undefined,
    dolbyVisionProfile: fallback.dolbyVisionProfile,
    beforeFirstFrame: fallback.beforeFirstFrame,
    underlyingDomain: fallback.underlyingDomain,
    underlyingCode: fallback.underlyingCode,
    ffmpegErrorCode: fallback.ffmpegErrorCode,
    playMethod: context.playMethod,
    itemType: context.itemType ?? undefined,
    offline: context.offline,
    engineVersion: fallback.engineVersion,
  };
  writeToLog(
    "WARN",
    "AetherEngine could not play this item, mpv took over",
    details,
  );
  Sentry.withScope((scope) => {
    scope.setLevel("warning");
    scope.setTag("player.fallback", "aether-to-mpv");
    scope.setTag("aether.kind", fallback.kind);
    if (fallback.route) scope.setTag("aether.route", fallback.route);
    if (details.videoCodec)
      scope.setTag("media.videoCodec", details.videoCodec);
    if (details.container) scope.setTag("media.container", details.container);
    if (details.videoRangeType)
      scope.setTag("media.videoRange", details.videoRangeType);
    if (fallback.engineVersion)
      scope.setTag("aether.version", fallback.engineVersion);
    scope.setContext("aetherFallback", details);
    scope.setFingerprint([
      "aether-fallback",
      fallback.kind,
      details.videoCodec ?? "?",
      details.videoRangeType ?? fallback.videoFormat ?? "?",
    ]);
    Sentry.captureMessage(`AetherEngine fell back to mpv: ${fallback.kind}`);
  });
};
