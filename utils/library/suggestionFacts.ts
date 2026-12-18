import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { runtimeTicksToMinutes } from "@/utils/time";

const GENRES = 2;

/** What helps to say yes or no at a glance: year, length, rating, genres. */
export const suggestionFacts = (item: BaseItemDto): string[] => [
  ...(item.ProductionYear ? [String(item.ProductionYear)] : []),
  // A series' running time is an episode's, which reads as the whole show's.
  ...(item.RunTimeTicks && item.Type !== "Series"
    ? [runtimeTicksToMinutes(item.RunTimeTicks)]
    : []),
  ...(item.CommunityRating ? [`★ ${item.CommunityRating.toFixed(1)}`] : []),
  ...(item.Genres ?? []).slice(0, GENRES),
];
