import type {
  CodecProfile,
  DeviceProfile,
  MediaSourceInfo,
  MediaStream,
  ProfileCondition,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  HANDHELD_COVERED_SHARE,
  SAME_CUT_TOLERANCE_TICKS,
  SCREEN_COVERED_SHARE,
  TRANSCODE_SOURCE_HEIGHT,
} from "@/constants/VersionChoice";

/** What a version is chosen for. */
export type VersionConditions = {
  /** The profile the server is asked with: what the player decodes. */
  profile: DeviceProfile;
  /** The screen in physical pixels; missing when it is not known. */
  screen?: { width: number; height: number };
  /** The screen is a phone's or a tablet's, looked at up close and small. */
  handheld?: boolean;
  /** Whether the screen shows HDR now. */
  hdrScreen: boolean;
  /** The highest bitrate the server may send, in bit/s; missing for no cap. */
  maxBitrate?: number;
};

/** What the server has to do to a version before it plays, least first. */
enum Effort {
  /** Sent as the file it is. */
  None = 0,
  /** Repackaged, or its sound converted: the picture stays as it is. */
  KeepsPicture = 1,
  /** The picture is converted. */
  ConvertsPicture = 2,
  /** The server says nothing of its picture. */
  Unknown = 3,
}

const CODEC_ALIASES: Record<string, string> = { h265: "hevc" };

const codecName = (codec: string) => {
  const name = codec.trim().toLowerCase();
  return CODEC_ALIASES[name] ?? name;
};

/** A profile's list without entries takes everything, as on the server. */
const listed = (
  list: string | null | undefined,
  value: string | null | undefined,
): boolean => {
  if (!list) return true;
  if (!value) return false;
  const accepted = list.split(",").map(codecName);
  // A container can name several formats ("mov,mp4,m4a").
  return value.split(",").some((entry) => accepted.includes(codecName(entry)));
};

const conditionValue = (
  video: MediaStream,
  property: ProfileCondition["Property"],
): string | number | null | undefined => {
  switch (property) {
    case "VideoRangeType":
      return video.VideoRangeType;
    case "VideoLevel":
      return video.Level;
    case "VideoProfile":
      return video.Profile;
    case "VideoBitDepth":
      return video.BitDepth;
    case "Width":
      return video.Width;
    case "Height":
      return video.Height;
    default:
      return undefined;
  }
};

const meets = (video: MediaStream, condition: ProfileCondition): boolean => {
  const actual = conditionValue(video, condition.Property);
  if (actual === undefined || actual === null || actual === "") {
    return !condition.IsRequired;
  }
  const value = String(actual).toLowerCase();
  const expected = (condition.Value ?? "").toLowerCase();
  switch (condition.Condition) {
    case "Equals":
      return value === expected;
    case "NotEquals":
      return value !== expected;
    case "EqualsAny":
      return expected.split("|").includes(value);
    case "LessThanEqual":
      return Number(value) <= Number(expected);
    case "GreaterThanEqual":
      return Number(value) >= Number(expected);
    default:
      return true;
  }
};

const decodes = (
  video: MediaStream,
  codecProfiles: CodecProfile[] | null | undefined,
): boolean =>
  (codecProfiles ?? [])
    .filter(
      (profile) =>
        profile.Type === "Video" && listed(profile.Codec, video.Codec),
    )
    .every((profile) =>
      (profile.Conditions ?? []).every((condition) => meets(video, condition)),
    );

const videoOf = (source: MediaSourceInfo) =>
  source.MediaStreams?.find((stream) => stream.Type === "Video");

/** The track the server would play: its default, else the first. */
const audioOf = (source: MediaSourceInfo) => {
  const tracks = source.MediaStreams?.filter((s) => s.Type === "Audio") ?? [];
  return (
    tracks.find((s) => s.Index === source.DefaultAudioStreamIndex) ?? tracks[0]
  );
};

const bitrateOf = (source: MediaSourceInfo): number =>
  source.Bitrate ??
  source.MediaStreams?.reduce((sum, s) => sum + (s.BitRate ?? 0), 0) ??
  0;

/**
 * The height of the 16:9 frame a picture fills: a wide film is 1604 lines tall
 * in 4K, and its width is what tells it from 1440p.
 */
const frameHeight = (width: number, height: number) =>
  Math.max(
    Math.min(width, height),
    Math.round((Math.max(width, height) * 9) / 16),
  );

/** The height a 16:9 picture has on the screen: a phone is far wider than that. */
const pictureHeight = ({ width, height }: { width: number; height: number }) =>
  Math.min(
    Math.min(width, height),
    Math.round((Math.max(width, height) * 9) / 16),
  );

const effortFor = (
  source: MediaSourceInfo,
  { profile, maxBitrate }: VersionConditions,
): Effort => {
  const video = videoOf(source);
  if (!video) return Effort.Unknown;
  if (maxBitrate !== undefined && bitrateOf(source) > maxBitrate) {
    return Effort.ConvertsPicture;
  }
  if (!decodes(video, profile.CodecProfiles)) return Effort.ConvertsPicture;

  const audio = audioOf(source);
  const playsAsFile = profile.DirectPlayProfiles?.some(
    (direct) =>
      direct.Type === "Video" &&
      listed(direct.Container, source.Container) &&
      listed(direct.VideoCodec, video.Codec) &&
      (!audio || listed(direct.AudioCodec, audio.Codec)),
  );
  if (playsAsFile) return Effort.None;

  const keepsPicture = profile.TranscodingProfiles?.some(
    (target) =>
      target.Type === "Video" && listed(target.VideoCodec, video.Codec),
  );
  return keepsPicture ? Effort.KeepsPicture : Effort.ConvertsPicture;
};

/**
 * How good a version is, as numbers compared from the first on, the lower the
 * better: the least work for the server, then as much picture as the screen
 * shows, then the dynamic range it shows, then no more pixels than that, then
 * the higher bitrate.
 */
const rank = (
  source: MediaSourceInfo,
  conditions: VersionConditions,
): number[] => {
  const effort = effortFor(source, conditions);
  const video = videoOf(source);
  const height = frameHeight(video?.Width ?? 0, video?.Height ?? 0);
  const { screen, handheld } = conditions;
  const converted = effort >= Effort.ConvertsPicture;
  const needed = Math.min(
    screen
      ? pictureHeight(screen) *
          (handheld ? HANDHELD_COVERED_SHARE : SCREEN_COVERED_SHARE)
      : Number.POSITIVE_INFINITY,
    converted ? TRANSCODE_SOURCE_HEIGHT : Number.POSITIVE_INFINITY,
  );
  const isHdr =
    !!video?.VideoRangeType &&
    video.VideoRangeType !== "SDR" &&
    video.VideoRangeType !== "Unknown";
  // A converted picture is SDR in the end: from HDR it has to be mapped first.
  const wantsHdr = conditions.hdrScreen && !converted;
  return [
    effort,
    -Math.min(height, needed),
    isHdr === wantsHdr ? 0 : 1,
    height,
    -bitrateOf(source),
  ];
};

const isBetter = (a: number[], b: number[]): boolean => {
  const at = a.findIndex((value, index) => value !== b[index]);
  return at !== -1 && a[at] < b[at];
};

/** The versions that show the same film as `main`, itself included. */
const sameFilm = (sources: MediaSourceInfo[], main: MediaSourceInfo) =>
  sources.filter(
    (source) =>
      source === main ||
      ((source.Video3DFormat ?? null) === (main.Video3DFormat ?? null) &&
        (!source.RunTimeTicks ||
          !main.RunTimeTicks ||
          Math.abs(source.RunTimeTicks - main.RunTimeTicks) <=
            SAME_CUT_TOLERANCE_TICKS)),
  );

/**
 * The version to play on this device over this connection.
 *
 * The best one that plays without being converted; when there is none, the one
 * that converts best: large enough for the screen, without the work a 4K or
 * HDR source would cost the server. Between equals the server's order stands.
 * Another cut or a 3D version of the item's main version is never chosen for
 * the user.
 */
export const selectMediaSource = (
  sources: MediaSourceInfo[] | null | undefined,
  conditions: VersionConditions,
  itemId?: string | null,
): MediaSourceInfo | undefined => {
  if (!sources?.length) return undefined;
  const main = sources.find((source) => source.Id === itemId) ?? sources[0];
  const [first, ...others] = sameFilm(sources, main).map((source) => ({
    source,
    rank: rank(source, conditions),
  }));
  return others.reduce(
    (best, candidate) =>
      isBetter(candidate.rank, best.rank) ? candidate : best,
    first,
  ).source;
};
