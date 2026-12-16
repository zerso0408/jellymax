import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  useSeerrWatchlistEnabled,
  useSeerrWatchlistToggle,
} from "@/hooks/useSeerrWatchlist";
import { scaleSize } from "@/utils/scaleSize";
import type { SeerrWatchlistEntry } from "@/utils/seerr/watchlist";
import { TVButton } from "./TVButton";

export interface TVSeerrWatchlistButtonProps {
  entry: SeerrWatchlistEntry | undefined;
  disabled?: boolean;
}

/**
 * The bookmark on a TV item or Seerr page, the favorite button's shape:
 * puts the title on the user's Seerr watchlist, or takes it off.
 */
export const TVSeerrWatchlistButton: React.FC<TVSeerrWatchlistButtonProps> = ({
  entry,
  disabled,
}) => {
  const enabled = useSeerrWatchlistEnabled();
  const { onList, toggle, ready } = useSeerrWatchlistToggle(
    enabled ? entry : undefined,
  );

  if (!enabled || !ready) return null;

  return (
    <TVButton onPress={toggle} variant='glass' square disabled={disabled}>
      <Ionicons
        name={onList ? "bookmark" : "bookmark-outline"}
        size={scaleSize(28)}
        color='#FFFFFF'
      />
    </TVButton>
  );
};
