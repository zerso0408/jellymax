import { useIsFocused } from "expo-router";
import { useAtomValue } from "jotai";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, TVFocusGuideView, View } from "react-native";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { TVButton } from "@/components/tv/TVButton";
import { TVSeerrPosterCard } from "@/components/tv/TVSeerrPosterCard";
import { SEERR_TV_ROW_CARD_GAP } from "@/constants/Seerr";
import { getTVContentTop, useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSeerr } from "@/hooks/useSeerr";
import {
  useSeerrWatchlistShelves,
  type WatchlistTitle,
} from "@/hooks/useSeerrWatchlist";
import { useSeerrWatchlistMenu } from "@/hooks/useSeerrWatchlistMenu";
import { tvOptionModalAtom } from "@/utils/atoms/tvOptionModal";
import { scaleSize } from "@/utils/scaleSize";
import {
  watchlistFocusAfterMenu,
  watchlistKey,
  watchlistPosterResult,
} from "@/utils/seerr/watchlist";

/** A whole-page message in the TV type scale, with a Retry where one helps. */
const TVPageMessage: React.FC<{
  title: string;
  description: string;
  onRetry?: () => void;
  retrying?: boolean;
}> = ({ title, description, onRetry, retrying }) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: scaleSize(120),
      }}
    >
      <Text
        style={{
          fontSize: typography.title,
          fontWeight: "bold",
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          fontSize: typography.body,
          color: "#a3a3a3",
          textAlign: "center",
          marginTop: scaleSize(12),
          marginBottom: scaleSize(32),
        }}
      >
        {description}
      </Text>
      {/* Stays mounted while the list is asked again, so its focus stays. */}
      {onRetry && (
        <TVButton onPress={onRetry} variant='secondary'>
          {retrying ? (
            <Loader />
          ) : (
            <Text style={{ fontSize: typography.callout, fontWeight: "bold" }}>
              {t("home.retry")}
            </Text>
          )}
        </TVButton>
      )}
    </View>
  );
};

/**
 * The TV's Watchlist tab: the user's Seerr watchlist on its three shelves,
 * posters in a grid under each heading. A tab root, so nothing here asks for
 * the focus as it mounts (docs/conventions/tv.md); the user swipes down from
 * the tab bar.
 */
export const TVSeerrWatchlistPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const sizes = useScaledTVSizes();
  const typography = useScaledTVTypography();
  const { seerrApi } = useSeerr();
  const openMenu = useSeerrWatchlistMenu();
  const {
    shelves,
    visibleCount,
    data,
    isLoading,
    isFetching,
    errorUpdateCount,
    refetch,
  } = useSeerrWatchlistShelves();

  // The cards in the order the page shows them, to find a neighbour.
  const visibleKeys = useMemo(
    () => shelves.flatMap((s) => s.titles.map((t) => watchlistKey(t.entry))),
    [shelves],
  );

  // Android TV focuses nothing once a modal route closes, and a title the
  // menu removed takes its card with it. The card that should hold the focus
  // (the same title, else its neighbour) remounts with hasTVPreferredFocus,
  // the one way the focus reliably lands there
  // (.claude/learned-facts/android-tv-modal-close-loses-focus.md). The
  // modal's close() nulls its atom before router.back(), so the remount also
  // waits for this screen's focus, which only comes back once the pop ended.
  const isFocused = useIsFocused();
  const modalOpen = useAtomValue(tvOptionModalAtom) !== null;
  const menuFor = useRef<{ key: string; before: string[] } | null>(null);
  const [focus, setFocus] = useState<{ key?: string; epoch: number }>({
    epoch: 0,
  });
  const visibleKeysRef = useRef(visibleKeys);
  visibleKeysRef.current = visibleKeys;

  const handleLongPress = useCallback(
    (title: WatchlistTitle) => {
      menuFor.current = {
        key: watchlistKey(title.entry),
        before: visibleKeysRef.current,
      };
      openMenu(title);
    },
    [openMenu],
  );

  useEffect(() => {
    if (Platform.OS !== "android" || modalOpen || !isFocused) return;
    if (!menuFor.current) return;
    // Not before the idle task runs: a blur in between cancels it, and the
    // focus that comes back schedules one again.
    const task = requestIdleCallback(() => {
      const menu = menuFor.current;
      menuFor.current = null;
      if (!menu) return;
      setFocus((previous) => ({
        key: watchlistFocusAfterMenu(
          menu.before,
          visibleKeysRef.current,
          menu.key,
        ),
        epoch: previous.epoch + 1,
      }));
    });
    return () => cancelIdleCallback(task);
  }, [isFocused, modalOpen]);

  if (!seerrApi) {
    return (
      <TVPageMessage
        title={t("watchlists.seerr_not_configured_title")}
        description={t("watchlists.seerr_not_configured_description")}
      />
    );
  }

  if (!data && errorUpdateCount > 0) {
    return (
      <TVPageMessage
        title={t("watchlists.load_failed_title")}
        description={t("watchlists.seerr_load_failed_description")}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  if (isLoading && !data) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Loader />
      </View>
    );
  }

  if (!visibleCount) {
    return (
      <TVPageMessage
        title={t("watchlists.seerr_empty_title")}
        description={t("watchlists.seerr_empty_description_tv")}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: getTVContentTop(insets.top),
        paddingBottom: insets.bottom + 60,
        paddingHorizontal: sizes.padding.horizontal,
      }}
      style={{ overflow: "visible" }}
    >
      {/* Left and right stay in the grid: from the end of a short row the
          press would otherwise reach the outermost tab
          (.claude/learned-facts/tv-nav-tab-catches-short-grid-edge-press.md).
          Up and down stay free for the tab bar. */}
      <TVFocusGuideView trapFocusLeft trapFocusRight>
        {shelves.map(({ shelf, titles }) => (
          <View key={shelf} style={{ marginBottom: scaleSize(48) }}>
            <Text
              style={{
                fontSize: typography.heading,
                fontWeight: "bold",
                marginBottom: scaleSize(20),
              }}
            >
              {t(`watchlists.shelf_${shelf}`)}
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: scaleSize(SEERR_TV_ROW_CARD_GAP),
                overflow: "visible",
              }}
            >
              {titles.map((title) => {
                const key = watchlistKey(title.entry);
                const refocus = focus.key === key;
                return (
                  <TVSeerrPosterCard
                    key={refocus ? `${key}#${focus.epoch}` : key}
                    hasTVPreferredFocus={refocus}
                    item={watchlistPosterResult(title.entry, title.details)}
                    onLongPress={() => handleLongPress(title)}
                    onPress={() =>
                      router.push({
                        pathname: "/(auth)/(tabs)/(tv-watchlists)/seerr/page",
                        params: {
                          id: String(title.entry.tmdbId),
                          mediaType: title.entry.mediaType,
                        },
                      })
                    }
                  />
                );
              })}
            </View>
          </View>
        ))}
      </TVFocusGuideView>
    </ScrollView>
  );
};
