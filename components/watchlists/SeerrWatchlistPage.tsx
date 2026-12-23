import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import {
  cloneElement,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";
import { Button } from "@/components/Button";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { LibraryModeSwitch } from "@/components/library/LibraryModeSwitch";
import SeerrPoster from "@/components/posters/SeerrPoster";
import { SearchSortMenu } from "@/components/search/SearchSortMenu";
import type { SortOrder } from "@/components/search/searchSort";
import { LIBRARY_HEADER_SEGMENT_WIDTH } from "@/constants/LibraryOverview";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSeerr } from "@/hooks/useSeerr";
import { useSeerrWatchlistShelves } from "@/hooks/useSeerrWatchlist";
import { useSeerrWatchlistMenu } from "@/hooks/useSeerrWatchlistMenu";
import { watchlistKey, watchlistPosterResult } from "@/utils/seerr/watchlist";
import {
  arrangeWatchlist,
  naturalWatchlistOrder,
  WATCHLIST_SORTS,
  type WatchlistKind,
  type WatchlistSort,
  watchlistKinds,
} from "@/utils/seerr/watchlistView";

/** A whole-page message: an icon, a title, a line, and maybe a button. */
const PageMessage: React.FC<{
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  action?: { label: string; onPress: () => void; loading?: boolean };
}> = ({ icon, title, description, action }) => (
  <View className='flex-1 items-center justify-center px-8'>
    <Ionicons name={icon} size={64} color='#4b5563' />
    <Text className='text-xl font-semibold mt-4 text-center'>{title}</Text>
    <Text className='text-neutral-400 text-center mt-2 mb-6'>
      {description}
    </Text>
    {action && (
      <Button
        onPress={action.onPress}
        loading={action.loading}
        className='px-6'
      >
        <Text className='font-semibold'>{action.label}</Text>
      </Button>
    )}
  </View>
);

/**
 * The phone's watchlist: the user's Seerr watchlist on three shelves, what
 * can be played, what was asked for and what is missing. Each poster opens
 * the Seerr page, which plays what the library has and requests the rest.
 * Above them, movies or series only, and the order within each shelf.
 */
/** An iPad's header holds the kinds, in its middle, and the sort. */
const CONTROLS_IN_HEADER = Platform.OS === "ios" && Platform.isPad;

export const SeerrWatchlistPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
  const [refreshing, setRefreshing] = useState(false);
  const [kind, setKind] = useState<WatchlistKind>("all");
  const [sort, setSort] = useState<WatchlistSort>("added");
  const [order, setOrder] = useState<SortOrder>("desc");

  const kinds = useMemo(
    () => watchlistKinds(shelves.flatMap((s) => s.titles)),
    [shelves],
  );
  // A kind picked before its last title left the list falls back to all.
  const shownKind = kinds.includes(kind) ? kind : "all";
  const arranged = useMemo(
    () =>
      shelves
        .map((s) => ({
          ...s,
          titles: arrangeWatchlist(s.titles, shownKind, sort, order),
        }))
        .filter((s) => s.titles.length > 0),
    [shelves, shownKind, sort, order],
  );
  // Whole keys, so the catalogue check sees each one used.
  const kindLabels: Record<WatchlistKind, string> = {
    all: t("search.filters.all"),
    movie: t("search.filters.movies"),
    tv: t("search.filters.series"),
  };
  const sortLabels: Record<WatchlistSort, string> = {
    added: t("library.sort_options.date_added"),
    name: t("library.sort_options.name"),
    year: t("library.sort_options.production_year"),
    rating: t("library.sort_options.community_rating"),
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const sortMenu = (
    <SearchSortMenu
      sorts={WATCHLIST_SORTS.map((value) => ({
        value,
        label: sortLabels[value],
      }))}
      sort={sort}
      onSort={(value) => {
        setSort(value);
        setOrder(naturalWatchlistOrder(value));
      }}
      order={order}
      onOrder={setOrder}
      t={t}
    />
  );

  const navigation = useNavigation();
  const showsList = !!seerrApi && !!data && visibleCount > 0;
  const kindsKey = kinds.join(",");
  // kindsKey and the sort stand for the labels and the menu, made anew on
  // every render: the header is set again only when they change.
  useLayoutEffect(() => {
    if (!CONTROLS_IN_HEADER) return;
    navigation.setOptions({
      headerTitle:
        showsList && kinds.length > 1
          ? () => (
              <LibraryModeSwitch
                compact
                inHeader
                width={kinds.length * LIBRARY_HEADER_SEGMENT_WIDTH}
                segments={kinds.map((key) => ({
                  key,
                  label: kindLabels[key],
                }))}
                selected={shownKind}
                onSelect={setKind}
              />
            )
          : "",
      headerRight: showsList
        ? () => cloneElement(sortMenu, { inHeader: true })
        : undefined,
    });
  }, [navigation, showsList, kindsKey, shownKind, sort, order, t]);

  if (!seerrApi) {
    return (
      <PageMessage
        icon='settings-outline'
        title={t("watchlists.seerr_not_configured_title")}
        description={t("watchlists.seerr_not_configured_description")}
        action={{
          label: t("watchlists.go_to_settings"),
          onPress: () => router.push("/settings/plugins/seerr/page"),
        }}
      />
    );
  }

  // A read that failed with no list stays failed while it is asked again,
  // so the Retry is not swapped for the loader under the user's finger.
  if (!data && errorUpdateCount > 0) {
    return (
      <PageMessage
        icon='cloud-offline-outline'
        title={t("watchlists.load_failed_title")}
        description={t("watchlists.seerr_load_failed_description")}
        action={{
          label: t("home.retry"),
          onPress: () => void refetch(),
          loading: isFetching,
        }}
      />
    );
  }

  if (isLoading && !data) {
    return (
      <View
        testID='watchlist-loading'
        className='flex-1 items-center justify-center'
      >
        <Loader />
      </View>
    );
  }

  if (!visibleCount) {
    return (
      <PageMessage
        icon='bookmark-outline'
        title={t("watchlists.seerr_empty_title")}
        description={t("watchlists.seerr_empty_description")}
      />
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingTop: Platform.OS === "android" ? 10 : 0,
        paddingBottom: 100,
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
      }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      {!CONTROLS_IN_HEADER && (
        <View className='flex-row items-center mb-4'>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            style={{ flex: 1 }}
          >
            {kinds.length > 1 &&
              kinds.map((value) => {
                const selected = value === shownKind;
                return (
                  <TouchableOpacity
                    key={value}
                    testID={`watchlist-kind-${value}`}
                    onPress={() => setKind(value)}
                    accessibilityRole='tab'
                    accessibilityState={{ selected }}
                    className={`rounded-full px-4 py-2 ${
                      selected ? "bg-accent-600" : "bg-neutral-900"
                    }`}
                  >
                    <Text
                      className={
                        selected
                          ? "font-semibold text-black"
                          : "text-neutral-300"
                      }
                    >
                      {kindLabels[value]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </ScrollView>
          {sortMenu}
        </View>
      )}
      {arranged.map(({ shelf, titles }) => (
        <View key={shelf} className='mb-6'>
          <Text className='text-lg font-bold pb-3'>
            {t(`watchlists.shelf_${shelf}`)}
          </Text>
          <View className='flex-row flex-wrap' style={{ rowGap: 16 }}>
            {titles.map((title) => (
              <SeerrPoster
                key={watchlistKey(title.entry)}
                item={watchlistPosterResult(title.entry, title.details)}
                onLongPress={() => openMenu(title)}
              />
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
};
