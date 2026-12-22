/**
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type {
  DeviceProfile,
  SubtitleProfile,
} from "@jellyfin/sdk/lib/generated-client/models";
import MediaTypes from "../../constants/MediaTypes";

/**
 * What the browser's own video element plays, asked of it once. Kept apart
 * from the profile so a spec can describe a browser without one.
 */
export type BrowserMediaSupport = {
  hevc: boolean;
  vp9: boolean;
  av1: boolean;
  /** AC-3 and E-AC-3: Edge and Safari decode them, Chrome and Firefox do not. */
  dolbyAudio: boolean;
  /** HLS played by the element itself (Safari); others go through hls.js. */
  nativeHls: boolean;
};

const NO_SUPPORT: BrowserMediaSupport = {
  hevc: false,
  vp9: false,
  av1: false,
  dolbyAudio: false,
  nativeHls: false,
};

/**
 * Asks the browser what it decodes. MediaSource's answer counts as well as the
 * element's: hls.js and a fragmented stream go through MediaSource, where
 * Chrome answers for HEVC differently than for a plain file.
 */
export const probeBrowserMediaSupport = (): BrowserMediaSupport => {
  if (typeof document === "undefined") return NO_SUPPORT;
  const video = document.createElement("video");
  const mse = (globalThis as { MediaSource?: typeof MediaSource }).MediaSource;
  const plays = (type: string) =>
    video.canPlayType(type) !== "" ||
    (typeof mse?.isTypeSupported === "function" && mse.isTypeSupported(type));
  return {
    hevc:
      plays('video/mp4; codecs="hvc1.1.6.L120.90"') ||
      plays('video/mp4; codecs="hev1.1.6.L120.90"'),
    vp9: plays('video/webm; codecs="vp9"'),
    av1: plays('video/mp4; codecs="av01.0.08M.08"'),
    dolbyAudio:
      plays('audio/mp4; codecs="ac-3"') && plays('audio/mp4; codecs="ec-3"'),
    nativeHls: video.canPlayType("application/vnd.apple.mpegurl") !== "",
  };
};

/**
 * Subtitles in a browser: the element shows WebVTT only, so every text format
 * is asked for as a .vtt file the server converts, and image formats are
 * burned into the picture.
 */
const BROWSER_SUBTITLE_PROFILES: SubtitleProfile[] = [
  ...[
    "vtt",
    "srt",
    "subrip",
    "ass",
    "ssa",
    "mov_text",
    "ttml",
    "microdvd",
    "mpl2",
    "smi",
    "sub",
    "text",
  ].map((format) => ({ Format: format, Method: "External" as const })),
  ...["pgssub", "pgs", "dvdsub", "vobsub", "dvbsub", "xsub", "teletext"].map(
    (format) => ({ Format: format, Method: "Encode" as const }),
  ),
];

/**
 * The device profile of a browser playing through its own video element: what
 * it decodes is played as the file, everything else the server turns into
 * H.264 over HLS. HDR is transcoded: a browser shows it washed out on most
 * screens, and the server maps it to SDR.
 */
export const generateBrowserDeviceProfile = (
  support: BrowserMediaSupport = probeBrowserMediaSupport(),
  maxAudioChannels = "2",
): DeviceProfile => {
  const videoCodecs = [
    "h264",
    ...(support.hevc ? ["hevc"] : []),
    ...(support.vp9 ? ["vp9"] : []),
    ...(support.av1 ? ["av1"] : []),
  ];
  const audioCodecs = [
    "aac",
    "mp3",
    "opus",
    "flac",
    ...(support.dolbyAudio ? ["ac3", "eac3"] : []),
  ];
  const webmVideo = ["vp8", ...(support.vp9 ? ["vp9"] : [])].concat(
    support.av1 ? ["av1"] : [],
  );

  return {
    Name: "1. Browser",
    MaxStaticBitrate: 999_999_999,
    MaxStreamingBitrate: 999_999_999,
    MusicStreamingTranscodingBitrate: 384_000,
    DirectPlayProfiles: [
      {
        Type: MediaTypes.Video,
        Container: "mp4,m4v,mov",
        VideoCodec: videoCodecs.join(","),
        AudioCodec: audioCodecs.join(","),
      },
      {
        Type: MediaTypes.Video,
        Container: "webm",
        VideoCodec: webmVideo.join(","),
        AudioCodec: "vorbis,opus",
      },
      {
        Type: MediaTypes.Audio,
        Container: "mp3,m4a,aac,flac,ogg,oga,opus,webm,wav",
        AudioCodec: "mp3,aac,flac,vorbis,opus,pcm_s16le,pcm_s24le",
      },
    ],
    TranscodingProfiles: [
      {
        Type: MediaTypes.Video,
        Context: "Streaming",
        Protocol: "hls",
        Container: "ts",
        VideoCodec: "h264",
        AudioCodec: "aac,mp3",
        MaxAudioChannels: maxAudioChannels,
        BreakOnNonKeyFrames: true,
      },
      {
        Type: MediaTypes.Audio,
        Context: "Streaming",
        Protocol: "http",
        Container: "mp3",
        AudioCodec: "mp3",
        MaxAudioChannels: "2",
      },
    ],
    CodecProfiles: [
      {
        Type: MediaTypes.Video,
        Codec: "h264",
        Conditions: [
          {
            Condition: "EqualsAny",
            Property: "VideoProfile",
            Value: "high|main|baseline|constrained baseline",
            IsRequired: false,
          },
          {
            Condition: "LessThanEqual",
            Property: "VideoLevel",
            Value: "52",
            IsRequired: false,
          },
          {
            Condition: "EqualsAny",
            Property: "VideoRangeType",
            Value: "SDR",
            IsRequired: false,
          },
        ],
      },
      ...(support.hevc
        ? [
            {
              Type: MediaTypes.Video,
              Codec: "hevc",
              Conditions: [
                {
                  Condition: "EqualsAny" as const,
                  Property: "VideoRangeType" as const,
                  Value: "SDR",
                  IsRequired: false,
                },
              ],
            },
          ]
        : []),
    ],
    SubtitleProfiles: BROWSER_SUBTITLE_PROFILES,
  };
};
