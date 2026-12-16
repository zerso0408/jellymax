import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import type { FC } from "react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { RoundButton } from "@/components/RoundButton";
import {
  useSeerrWatchlistEnabled,
  useSeerrWatchlistToggle,
} from "@/hooks/useSeerrWatchlist";
import { watchlistEntryOfItem } from "@/utils/seerr/watchlist";

interface Props extends ViewProps {
  item: BaseItemDto;
}

/**
 * The bookmark in a film's or series' header: puts it on the user's Seerr
 * watchlist, or takes it off. Seerr keys titles by their TMDB id, so an item
 * without one (and a season or an episode) has no bookmark.
 */
export const AddToWatchlist: FC<Props> = ({ item, ...props }) => {
  const { t } = useTranslation();
  const enabled = useSeerrWatchlistEnabled();
  const entry = useMemo(() => watchlistEntryOfItem(item), [item]);
  const { onList, toggle, ready } = useSeerrWatchlistToggle(
    enabled ? entry : undefined,
  );

  if (!enabled || !entry || !ready) return null;

  return (
    <View {...props}>
      <RoundButton
        size='large'
        onPress={toggle}
        accessibilityRole='button'
        accessibilityLabel={t(
          onList
            ? "watchlists.remove_from_watchlist"
            : "watchlists.add_to_watchlist",
        )}
        accessibilityState={{ selected: onList }}
      >
        <HeaderIcon name={onList ? "watchlisted" : "watchlist"} />
      </RoundButton>
    </View>
  );
};
