import type { MediaStream } from "@jellyfin/sdk/lib/generated-client/models";

/**
 * The resolution class of a video stream. Width decides first: a scope film
 * in 1080p is 1920x800, so its height alone would call it 720p. The height
 * still counts for the rare portrait or cropped-width source.
 */
export function resolutionLabel(
  stream: Pick<MediaStream, "Width" | "Height">,
): string | undefined {
  const width = stream.Width ?? 0;
  const height = stream.Height ?? 0;
  if (width >= 3200 || height >= 1800) return "4K";
  if (width >= 1800 || height >= 1000) return "1080p";
  if (width >= 1200 || height >= 700) return "720p";
  if (width > 0 || height > 0) return "SD";
  return undefined;
}

/** Dolby Vision, HDR10+, HDR10 or HLG; nothing for SDR. */
export function dynamicRangeLabel(
  stream: Pick<
    MediaStream,
    "VideoRangeType" | "VideoRange" | "DvVersionMajor" | "DvVersionMinor"
  >,
): string | undefined {
  const type = stream.VideoRangeType ?? "";
  if (
    type.startsWith("DOVI") ||
    stream.DvVersionMajor != null ||
    stream.DvVersionMinor != null
  ) {
    return "Dolby Vision";
  }
  if (type === "HDR10Plus") return "HDR10+";
  if (type === "HDR10") return "HDR10";
  if (type === "HLG") return "HLG";
  // An older server reports only the range, not its kind.
  if (stream.VideoRange === "HDR") return "HDR";
  return undefined;
}

/**
 * The immersive format of an audio stream when it has one (Jellyfin names it
 * in the profile, "TrueHD + Atmos", "DTS-HD MA + DTS:X"), else its channel
 * layout when it is more than stereo.
 */
export function audioFormatLabel(
  stream: Pick<MediaStream, "Profile" | "Channels" | "ChannelLayout">,
): string | undefined {
  const profile = stream.Profile ?? "";
  if (/atmos/i.test(profile)) return "Dolby Atmos";
  if (/dts:x/i.test(profile)) return "DTS:X";
  const channels = stream.Channels ?? 0;
  if (channels < 3) return undefined;
  // 6 channels are 5.1 and 8 are 7.1: one of them is the LFE.
  return channels >= 6 ? `${channels - 1}.1` : `${channels}.0`;
}

/**
 * What a TV detail page shows beside the rating: resolution, dynamic range
 * and the sound of the audio track that will play.
 */
export function mediaFormatBadges(
  streams: MediaStream[] | null | undefined,
  audioIndex?: number,
): string[] {
  if (!streams?.length) return [];
  const video = streams.find((s) => s.Type === "Video");
  const audio =
    streams.find((s) => s.Type === "Audio" && s.Index === audioIndex) ??
    streams.find((s) => s.Type === "Audio" && s.IsDefault) ??
    streams.find((s) => s.Type === "Audio");
  return [
    video && resolutionLabel(video),
    video && dynamicRangeLabel(video),
    audio && audioFormatLabel(audio),
  ].filter((label): label is string => !!label);
}
