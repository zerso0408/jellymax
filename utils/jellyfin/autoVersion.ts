import type { Api } from "@jellyfin/sdk";
import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client/models";
import { Platform } from "react-native";
import { AUTO_BITRATE_VALUE, MAX_BITRATE_VALUE } from "@/constants/Bitrate";
import { UNMEASURED_VERSION_BITRATE } from "@/constants/VersionChoice";
import { getActivePlayerType, type Settings } from "@/utils/atoms/settings";
import { type BitrateRequest, withDefaultBitrate } from "@/utils/bitrate";
import {
  receiverConditions,
  type VersionReceiver,
} from "@/utils/cast/receiverConditions";
import { autoBitrateOn, bitrateRequestFor } from "@/utils/cast/remoteQuality";
import { readDisplay } from "@/utils/display";
import { getPlayedVersion } from "@/utils/playedVersions";
import { generateDeviceProfile } from "@/utils/profiles/native";
import { autoBitrateOptions } from "./autoBitrateOptions";
import { lastDetection } from "./bitrateTest";
import { isLiveTvItem } from "./media/isLiveTvItem";
import { selectMediaSource } from "./selectMediaSource";
import { supportsPerVersionUserData } from "./serverVersion";

/**
 * Whether the app chooses among the versions of `item`. A channel's sources
 * are its tuners, which the server picks from.
 */
export const hasVersionChoice = (
  item: BaseItemDto | null | undefined,
): item is BaseItemDto =>
  (item?.MediaSources?.length ?? 0) > 1 && !isLiveTvItem(item);

/**
 * The quality an item plays at: a receiver's is its own, whatever the item
 * page says for this device.
 */
export const versionQuality = (
  settings: Settings | null | undefined,
  quality: BitrateRequest | undefined,
  receiver: VersionReceiver | null | undefined,
): BitrateRequest =>
  receiver
    ? bitrateRequestFor(receiver, settings?.remotePlaybackQuality)
    : withDefaultBitrate(quality, settings?.defaultBitrate);

const readMaxBitrate = (
  api: Api,
  settings: Settings,
  quality: BitrateRequest,
  receiver: VersionReceiver | null | undefined,
): number | undefined => {
  if (quality === MAX_BITRATE_VALUE) return undefined;
  if (quality !== AUTO_BITRATE_VALUE) return quality;
  const measured = lastDetection(api, autoBitrateOptions(settings)).bitrate;
  return (
    (receiver ? autoBitrateOn(measured, receiver.modelName) : measured) ??
    UNMEASURED_VERSION_BITRATE
  );
};

/**
 * The version an unfinished item was being watched in, if that is known.
 *
 * From Jellyfin 12 on each version keeps its own resume point: the latest one
 * started wins, among the item and the `alternates` the caller has loaded.
 * Before that the resume point is the item's, and only this device knows the
 * version it last played.
 */
const watchedVersionId = (
  item: BaseItemDto,
  serverVersion: string | null | undefined,
  alternates: BaseItemDto[],
): string | undefined => {
  if (supportsPerVersionUserData(serverVersion)) {
    const started = [item, ...alternates].filter(
      (version) => (version.UserData?.PlaybackPositionTicks ?? 0) > 0,
    );
    const playedAt = (version: BaseItemDto) =>
      Date.parse(version.UserData?.LastPlayedDate ?? "") || 0;
    return started.sort((a, b) => playedAt(b) - playedAt(a))[0]?.Id;
  }
  return item.Id && (item.UserData?.PlaybackPositionTicks ?? 0) > 0
    ? getPlayedVersion(item.Id)
    : undefined;
};

export type AutoVersionContext = {
  api: Api | null | undefined;
  settings: Settings | null | undefined;
  /** The quality the playback is asked at; the default one when missing. */
  quality?: BitrateRequest;
  serverVersion?: string | null;
  /** The other versions' own items, with their resume points. */
  alternates?: BaseItemDto[];
  /** Off where the item does not start at the user's own resume point. */
  resumes?: boolean;
  /** The TV it is sent to, chosen for instead of this device. */
  receiver?: VersionReceiver | null;
};

/**
 * The version of `item` to preselect: the one being watched, else the one that
 * suits the device it plays on and the connection. Undefined with nothing to
 * choose from; the server's first version stands then.
 */
export const autoMediaSource = (
  item: BaseItemDto | null | undefined,
  {
    api,
    settings,
    quality,
    serverVersion,
    alternates = [],
    resumes = true,
    receiver,
  }: AutoVersionContext,
): MediaSourceInfo | undefined => {
  if (!api || !settings || !hasVersionChoice(item)) return undefined;
  const sources = item.MediaSources ?? [];

  const watchedId = resumes
    ? watchedVersionId(item, serverVersion, alternates)
    : undefined;
  const watched =
    watchedId && sources.find((source) => source.Id === watchedId);
  if (watched) return watched;

  return selectMediaSource(
    sources,
    {
      ...(receiver
        ? receiverConditions(receiver)
        : {
            ...readDisplay(),
            // A phone held in the hand hides what a monitor shows.
            handheld: Platform.OS !== "web" && !Platform.isTV,
            profile: generateDeviceProfile({
              player: getActivePlayerType(settings),
              audioMode: settings.audioTranscodeMode,
            }),
          }),
      maxBitrate: readMaxBitrate(
        api,
        settings,
        versionQuality(settings, quality, receiver),
        receiver,
      ),
    },
    item.Id,
  );
};
