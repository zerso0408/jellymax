import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { SelectedOptions } from "@/components/ItemContent";
import type { Bitrate } from "@/constants/Playback";
import { useAutoVersion } from "@/hooks/useAutoVersion";
import useDefaultPlaySettings from "@/hooks/useDefaultPlaySettings";
import type { Settings } from "@/utils/atoms/settings";
import { toBitrateRequest } from "@/utils/bitrate";
import type { DownloadedTrackIndexes } from "@/utils/downloads/recordedTracks";
import { getVersionTrackDefaults } from "@/utils/jellyfin/getDefaultPlaySettings";

/** What was picked by hand for an item. */
type HandPick = {
  itemId: string;
  bitrate?: Bitrate;
  /** A version or a track was picked. */
  holds: boolean;
};

/** The options of a page, with the file of a subtitle saved on this device (TV). */
type PlayOptions = SelectedOptions & { subtitlePath?: string };

/**
 * The version, tracks and quality an item page plays, on phones and TV: the
 * defaults until the user picks something.
 *
 * Where the app chooses among several versions, a pick of a version or a track
 * holds, whatever is chosen after it (the connection measured, the page's item
 * fetched again), and a picked quality is chosen for again.
 */
export const usePlayOptions = ({
  item,
  itemWithSources,
  settings,
  offline,
  downloadedTracks,
}: {
  item: BaseItemDto | null | undefined;
  /** The item with its versions, once the page has loaded it. */
  itemWithSources: BaseItemDto | null | undefined;
  settings: Settings | null;
  offline: boolean;
  /** The tracks in the downloaded file, when that is what plays. */
  downloadedTracks?: DownloadedTrackIndexes | null;
}) => {
  const [selectedOptions, setSelectedOptions] = useState<
    PlayOptions | undefined
  >(undefined);
  const [handPick, setHandPick] = useState<HandPick>();
  const picked = handPick?.itemId === item?.Id ? handPick : undefined;

  const { mediaSource, isPending, chooses } = useAutoVersion(
    itemWithSources,
    settings,
    {
      offline,
      quality: picked?.bitrate && toBitrateRequest(picked.bitrate),
    },
  );
  const source = itemWithSources ?? item;
  const {
    defaultAudioIndex,
    defaultBitrate,
    defaultMediaSource,
    defaultSubtitleIndex,
  } = useDefaultPlaySettings(source, settings, mediaSource);

  useEffect(() => {
    if (picked?.holds) return;
    setSelectedOptions({
      bitrate: picked?.bitrate ?? defaultBitrate,
      mediaSource: defaultMediaSource ?? undefined,
      subtitleIndex:
        downloadedTracks?.subtitleStreamIndex ?? defaultSubtitleIndex ?? -1,
      audioIndex: downloadedTracks?.audioStreamIndex ?? defaultAudioIndex,
    });
  }, [
    defaultAudioIndex,
    defaultBitrate,
    defaultSubtitleIndex,
    defaultMediaSource,
    downloadedTracks,
    picked,
  ]);

  // Through a ref: a TV menu keeps the callback it was opened with, and the
  // version may be chosen again under it.
  const latest = useRef({ selectedOptions, picked, source, settings, chooses });
  latest.current = { selectedOptions, picked, source, settings, chooses };

  const pickOptions = useCallback(
    (action: SetStateAction<PlayOptions | undefined>) => {
      const { selectedOptions, picked, source, settings, chooses } =
        latest.current;
      const next =
        typeof action === "function" ? action(selectedOptions) : action;
      if (!next || !selectedOptions || !source?.Id) return;

      const { bitrate, mediaSource } = next;
      const pickedVersion =
        mediaSource && mediaSource.Id !== selectedOptions.mediaSource?.Id;
      const tracks =
        pickedVersion && getVersionTrackDefaults(source, mediaSource, settings);
      // Stream indexes are per version: the ones selected say nothing of it.
      const options = tracks
        ? {
            ...next,
            audioIndex: tracks.audioIndex ?? next.audioIndex,
            subtitleIndex: tracks.subtitleIndex,
            subtitlePath: undefined,
          }
        : next;
      const samePick = bitrate === selectedOptions.bitrate;
      const pick = {
        itemId: source.Id,
        bitrate: samePick ? picked?.bitrate : bitrate,
        holds: picked?.holds || samePick,
      };
      latest.current = {
        ...latest.current,
        selectedOptions: options,
        picked: chooses ? pick : picked,
      };
      if (chooses) setHandPick(pick);
      setSelectedOptions(options);
    },
    [],
  );

  return {
    selectedOptions,
    pickOptions,
    /** The version being watched is not known yet: nothing to play so far. */
    isVersionPending: isPending,
    /** The app chooses among the item's versions. */
    choosesVersion: chooses,
  };
};
