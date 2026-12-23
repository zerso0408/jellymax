import type { DeviceProfile } from "@jellyfin/sdk/lib/generated-client/models";
import { CHROMECAST_STICK_MODEL } from "@/constants/Cast";
import type { RemoteTarget } from "@/modules/mpv-player/src/cast/Cast.types";
import type { VersionConditions } from "@/utils/jellyfin/selectMediaSource";

/** The TV an item is sent to instead of playing here. */
export type VersionReceiver = Pick<RemoteTarget, "id" | "kind"> & {
  /** The model the Cast SDK names; missing until the session is there. */
  modelName?: string | null;
};

/**
 * What a receiver plays, for choosing a version only: the receiver asks the
 * server with its own profile, which this app never sees.
 */
const receiverProfile = (videoCodecs: string): DeviceProfile => ({
  DirectPlayProfiles: [
    {
      Type: "Video",
      Container: "mp4,m4v,webm",
      VideoCodec: videoCodecs,
      AudioCodec: "aac,mp3,opus,vorbis,flac",
    },
  ],
  TranscodingProfiles: [
    { Type: "Video", Container: "ts", VideoCodec: videoCodecs },
  ],
  CodecProfiles: [
    {
      Type: "Video",
      Codec: "h264",
      Conditions: [
        {
          Condition: "LessThanEqual",
          Property: "VideoBitDepth",
          Value: "8",
          IsRequired: false,
        },
      ],
    },
    {
      Type: "Video",
      Codec: "hevc",
      // Dolby Vision with no HDR10 picture under it.
      Conditions: [
        {
          Condition: "NotEquals",
          Property: "VideoRangeType",
          Value: "DOVI",
          IsRequired: false,
        },
      ],
    },
  ],
});

const STICK_PROFILE = receiverProfile("h264,vp8");
const TV_PROFILE = receiverProfile("h264,hevc,vp8,vp9");

/**
 * The Chromecast stick is a 1080p H.264 player. Every other receiver is taken
 * for a 4K TV: the SDK tells the model and no more. HDR is not known either,
 * and an SDR version looks right on all of them.
 */
export const receiverConditions = ({
  modelName,
}: VersionReceiver): Omit<VersionConditions, "maxBitrate"> =>
  modelName === CHROMECAST_STICK_MODEL
    ? {
        profile: STICK_PROFILE,
        screen: { width: 1920, height: 1080 },
        hdrScreen: false,
      }
    : {
        profile: TV_PROFILE,
        screen: { width: 3840, height: 2160 },
        hdrScreen: false,
      };
