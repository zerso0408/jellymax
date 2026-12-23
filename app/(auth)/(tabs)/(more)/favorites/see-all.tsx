import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client";
import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import { FlashList } from "@shopify/flash-list";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { t } from "i18next";
import { useAtom } from "jotai";
import { useCallback, useMemo } from "react";
import { Platform, View } from "react-native";
import { panePosterColumns } from "@/components/cards/posterGridColumns";
import { useCardGrid } from "@/components/cards/useCardGrid";
import { Text } from "@/components/common/Text";
import { TitleFilterHeader } from "@/components/filters/TitleFilterHeader";
import { Loader } from "@/components/Loader";
import { useLargeWindow } from "@/hooks/useLargeWindow";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { useTitleFilters } from "@/hooks/useTitleFilters";
import { useTitleSource } from "@/hooks/useTitleSource";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { SortByOption, sortOptionsFor } from "@/utils/atoms/filters";
import { fetchSuggestions, fetchTitles } from "@/utils/library/localFilters";

type FavoriteTypes =
  | "Series"
  | "Movie"
  | "Episode"
  | "Video"
  | "BoxSet"
  | "Playlist";

const favoriteTypes: readonly FavoriteTypes[] = [
  "Series",
  "Movie",
  "Episode",
  "Video",
  "BoxSet",
  "Playlist",
] as const;

const FAVORITE_FILTERS = ["genres", "years", "officialRatings"] as const;
const FAVORITE_SORTS = sortOptionsFor(undefined).filter(
  ({ key }) => key !== SortByOption.Default,
);

function isFavoriteType(value: unknown): value is FavoriteTypes {
  return (
    typeof value === "string" &&
    (favoriteTypes as readonly string[]).includes(value)
  );
}

export default function FavoritesSeeAllScreen() {
  const insets = useSafeAreaInsets();
  const { hasSidebar, listWidth } = useSidebarPane();
  const { cardScale } = useLargeWindow();
  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);

  const searchParams = useLocalSearchParams<{
    type?: string;
    title?: string;
  }>();
  const typeParam = searchParams.type;
  const titleParam = searchParams.title;

  const itemType = useMemo(() => {
    if (!isFavoriteType(typeParam)) return null;
    return typeParam as BaseItemKind;
  }, [typeParam]);

  const headerTitle = useMemo(() => {
    if (typeof titleParam === "string" && titleParam.trim().length > 0)
      return titleParam;
    return "";
  }, [titleParam]);

  const pageSize = 50;

  const kinds = useMemo(() => (itemType ? [itemType] : []), [itemType]);
  const filters = useTitleFilters({
    id: `favorites-${itemType}`,
    kinds,
    offers: FAVORITE_FILTERS,
    sortOptions: FAVORITE_SORTS,
    defaultSortBy: SortByOption.SortName,
  });
  const { request, details, key: filterKey } = filters;
  const source = useTitleSource();
  const [sortBy] = filters.sort.sortBy;
  const [sortOrder] = filters.sort.sortOrder;

  const list = useMemo(
    (): LibraryApiGetItemsRequest => ({
      userId: user?.Id,
      ...request,
      sortBy:
        sortBy === SortByOption.SortName
          ? ["SeriesSortName", "SortName"]
          : [sortBy, "SortName"],
      sortOrder: [sortOrder],
      // Not only favorites the filter names: the page lists nothing else.
      filters: ["IsFavorite", ...(request.filters ?? [])],
      recursive: true,
      fields: ["PrimaryImageAspectRatio"],
      collapseBoxSetItems: false,
      excludeLocationTypes: ["Virtual"],
      enableTotalRecordCount: true,
      includeItemTypes: kinds,
    }),
    [user?.Id, request, sortBy, sortOrder, kinds],
  );

  const fetchItems = useCallback(
    async ({ pageParam }: { pageParam: number }): Promise<BaseItemDto[]> => {
      if (!source || !itemType) return [];
      const { Items } = await fetchTitles(source, {
        request: { ...list, startIndex: pageParam, limit: pageSize },
        details,
      });
      return Items || [];
    },
    [source, itemType, list, details],
  );

  const { data, isFetching, fetchNextPage, hasNextPage, isLoading } =
    useInfiniteQuery({
      queryKey: ["favorites", "see-all", itemType, filterKey],
      queryFn: ({ pageParam = 0 }) => fetchItems({ pageParam }),
      getNextPageParam: (lastPage, pages) => {
        if (!lastPage || lastPage.length < pageSize) return undefined;
        return pages.reduce((acc, page) => acc + page.length, 0);
      },
      initialPageParam: 0,
      enabled: !!api && !!user?.Id && !!itemType,
    });

  const flatData = useMemo(() => data?.pages.flat() ?? [], [data]);

  const nrOfCols = useMemo(() => {
    if (hasSidebar) return panePosterColumns(listWidth, cardScale);
    if (listWidth < 350) return 2;
    if (listWidth < 600) return 3;
    if (listWidth < 900) return 5;
    return 6;
  }, [hasSidebar, listWidth, cardScale]);

  const grid = useCardGrid({
    items: flatData,
    columns: nrOfCols,
    width: listWidth,
    enableActionSheet: true,
  });

  const handleEndReached = useCallback(() => {
    if (hasNextPage) {
      fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage]);

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: headerTitle,
          headerBlurEffect: "none",
          // Only iOS lays the list out under a transparent header
          // (contentInsetAdjustmentBehavior); on Android the first row of
          // posters would sit beneath it.
          headerTransparent: Platform.OS === "ios",
          headerShadowVisible: false,
        }}
      />
      {!itemType ? (
        <View className='flex-1 items-center justify-center px-6'>
          <Text className='text-neutral-500'>{t("favorites.noData")}</Text>
        </View>
      ) : (
        <FlashList
          data={grid.data}
          renderItem={grid.renderItem}
          keyExtractor={grid.keyExtractor}
          numColumns={nrOfCols}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.8}
          contentInsetAdjustmentBehavior='automatic'
          contentContainerStyle={{
            paddingBottom: 24,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          }}
          ItemSeparatorComponent={() => (
            <View style={{ height: grid.rowGap }} />
          )}
          ListHeaderComponent={
            <TitleFilterHeader
              id={`favorites-${itemType}`}
              filters={filters}
              chipInHeader
              fetchSuggestions={
                source
                  ? () => fetchSuggestions(source, { request: list, details })
                  : undefined
              }
            />
          }
          ListEmptyComponent={
            isLoading ? null : (
              <View className='flex flex-col items-center justify-center h-full py-12'>
                <Text className='font-bold text-xl text-neutral-500'>
                  {t("home.no_items")}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            isFetching ? (
              <View style={{ paddingVertical: 16 }}>
                <Loader />
              </View>
            ) : null
          }
        />
      )}
      {grid.actionSheet}
    </>
  );
}
