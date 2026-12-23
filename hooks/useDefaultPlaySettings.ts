import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client";
import { useMemo } from "react";
import type { Settings } from "@/utils/atoms/settings";
import { getDefaultPlaySettings } from "@/utils/jellyfin/getDefaultPlaySettings";

/**
 * React hook wrapper for getDefaultPlaySettings.
 * Used in UI components for initial playback (no previous track state).
 *
 * @param item - The media item to play
 * @param settings - User settings (language preferences, bitrate, etc.)
 * @param mediaSource - The version to play, from useAutoVersion; the first when missing
 */
const useDefaultPlaySettings = (
  item: BaseItemDto | null | undefined,
  settings: Settings | null,
  mediaSource?: MediaSourceInfo,
) =>
  useMemo(() => {
    const {
      mediaSource: defaultMediaSource,
      audioIndex,
      subtitleIndex,
      bitrate,
    } = getDefaultPlaySettings(item, settings, { fallbackSource: mediaSource });

    return {
      defaultMediaSource,
      defaultAudioIndex: audioIndex,
      defaultSubtitleIndex: subtitleIndex,
      defaultBitrate: bitrate,
    };
  }, [item, settings, mediaSource]);

export default useDefaultPlaySettings;
