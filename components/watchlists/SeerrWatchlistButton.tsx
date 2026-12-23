import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import type { StyleProp, ViewStyle } from "react-native";
import { Button } from "@/components/Button";
import { Text } from "@/components/common/Text";
import { SeerrActionCell } from "@/components/seerr/SeerrHeroActions";
import {
  useSeerrWatchlistEnabled,
  useSeerrWatchlistToggle,
} from "@/hooks/useSeerrWatchlist";
import type { SeerrWatchlistEntry } from "@/utils/seerr/watchlist";

/**
 * "Add to watchlist" on the phone's Seerr page, under its request and play
 * buttons. A second press takes the title off again.
 */
export const SeerrWatchlistButton: React.FC<{
  entry: SeerrWatchlistEntry | undefined;
  className?: string;
  // NativeWind hands the classes a caller gives as this style.
  style?: StyleProp<ViewStyle>;
  /** A large window's cell beside the main action, as an item page's. */
  asCell?: boolean;
}> = ({ entry, className = "", style, asCell = false }) => {
  const { t } = useTranslation();
  const enabled = useSeerrWatchlistEnabled();
  const { onList, toggle, pending, ready } = useSeerrWatchlistToggle(
    enabled ? entry : undefined,
  );

  if (!enabled || !ready) return null;

  const label = t(
    onList ? "watchlists.on_watchlist" : "watchlists.add_to_watchlist",
  );
  if (asCell)
    return (
      <SeerrActionCell
        label={t("item_card.actions.watchlist")}
        icon={onList ? "watchlisted" : "watchlist"}
        onPress={toggle}
        accessibilityLabel={label}
        accessibilityHint={
          onList ? t("watchlists.remove_from_watchlist") : undefined
        }
        selected={onList}
        disabled={pending}
      />
    );
  return (
    <Button
      className={`bg-neutral-800 border-neutral-700 ${className}`}
      style={[{ borderWidth: 1, borderStyle: "solid" }, style]}
      accessibilityLabel={label}
      accessibilityHint={
        onList ? t("watchlists.remove_from_watchlist") : undefined
      }
      accessibilityState={{ selected: onList }}
      disabled={pending}
      onPress={toggle}
      iconLeft={
        <Ionicons
          name={onList ? "bookmark" : "bookmark-outline"}
          size={20}
          color='white'
        />
      }
    >
      <Text className='text-sm'>{label}</Text>
    </Button>
  );
};
