import type {
  AudioTrack,
  SubtitleTrack,
  VideoSource,
} from "../MpvPlayer.types";

/** One entry of mpv's `track-list` property, the fields read here. */
type MpvTrackNode = {
  id?: number;
  type?: string;
  title?: string;
  lang?: string;
  codec?: string;
  external?: boolean;
  "external-filename"?: string;
  "ff-index"?: number;
  selected?: boolean;
  "demux-channel-count"?: number;
};

const asTracks = (node: unknown): MpvTrackNode[] =>
  Array.isArray(node) ? (node as MpvTrackNode[]) : [];

/** The subtitle tracks of mpv's `track-list`, as the native views list them. */
export const subtitleTracksOf = (trackList: unknown): SubtitleTrack[] =>
  asTracks(trackList)
    .filter((track) => track.type === "sub" && typeof track.id === "number")
    .map((track) => ({
      id: track.id as number,
      title: track.title,
      lang: track.lang,
      codec: track.codec,
      external: track.external,
      externalFilename: track["external-filename"],
      ffIndex: track["ff-index"],
      selected: track.selected,
    }));

/** The audio tracks of mpv's `track-list`. */
export const audioTracksOf = (trackList: unknown): AudioTrack[] =>
  asTracks(trackList)
    .filter((track) => track.type === "audio" && typeof track.id === "number")
    .map((track) => ({
      id: track.id as number,
      title: track.title,
      lang: track.lang,
      codec: track.codec,
      channels: track["demux-channel-count"],
      selected: track.selected,
    }));

/**
 * mpv's `start` for a source, as the Android renderer sets it
 * (`mpvStartOption`): a live stream opens where it airs, a resumed file at
 * its position.
 */
export const mpvStartOption = (source: VideoSource): string => {
  if (source.isLive) return "none";
  const start = source.startPosition;
  return start && start > 0 ? start.toFixed(2) : "0";
};

/** The options set before `loadfile`, the user's cache settings among them. */
export const mpvLoadOptions = (
  source: VideoSource,
): [string, string | boolean | number][] => {
  const options: [string, string | boolean | number][] = [
    ["start", mpvStartOption(source)],
    ["loop-file", source.loop ? "inf" : "no"],
    ["pause", source.autoplay === false],
  ];
  const cache = source.cacheConfig;
  if (cache?.enabled) options.push(["cache", cache.enabled]);
  if (cache?.cacheSeconds) options.push(["cache-secs", cache.cacheSeconds]);
  if (cache?.maxBytes) {
    options.push(["demuxer-max-bytes", `${cache.maxBytes}MiB`]);
  }
  if (cache?.maxBackBytes) {
    options.push(["demuxer-max-back-bytes", `${cache.maxBackBytes}MiB`]);
  }
  return options;
};

/**
 * The commands that give mpv a source's headers, as Android sends them
 * (`MpvHttpHeaders.kt`): cleared, then one entry each. Setting the list as
 * one string splits a value that holds a comma.
 */
export const mpvHeaderCommands = (
  headers: Record<string, string> | undefined,
): string[][] => [
  ["change-list", "http-header-fields", "clr", ""],
  ...Object.entries(headers ?? {}).map(([name, value]) => [
    "change-list",
    "http-header-fields",
    "append",
    `${name}: ${value}`,
  ]),
];
