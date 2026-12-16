import { MediaStatus } from "./types";

/**
 * The one mark over a Seerr poster, kept as quiet as the library's: the green check when the
 * title is in the library, a small dark badge while it is on its way, and nothing for the rest.
 * Whether it is a movie or a series, and that it can be requested, the page says elsewhere.
 */
export type SeerrPosterBadge =
  | { kind: "available" }
  | { kind: "glass"; icon: "time-outline" | "checkmark" | "eye-off-outline" };

export const seerrPosterBadge = (
  status: MediaStatus | undefined,
): SeerrPosterBadge | undefined => {
  switch (status) {
    case MediaStatus.AVAILABLE:
      return { kind: "available" };
    case MediaStatus.PARTIALLY_AVAILABLE:
      return { kind: "glass", icon: "checkmark" };
    case MediaStatus.PENDING:
    case MediaStatus.PROCESSING:
      return { kind: "glass", icon: "time-outline" };
    case MediaStatus.BLOCKLISTED:
      return { kind: "glass", icon: "eye-off-outline" };
    default:
      return undefined;
  }
};
