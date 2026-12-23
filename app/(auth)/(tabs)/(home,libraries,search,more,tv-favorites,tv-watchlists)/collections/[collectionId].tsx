import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import type {
  BaseItemDto,
  BaseItemDtoQueryResult,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList } from "@shopify/flash-list";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useAtom } from "jotai";
import type React from "react";
import { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, useWindowDimensions, View } from "react-native";
import { posterGridColumns } from "@/components/cards/posterGridColumns";
import { useCardGrid } from "@/components/cards/useCardGrid";
import { TVCollectionContent } from "@/components/collections/TVCollectionContent";
import { Text } from "@/components/common/Text";
import { TitleFilterHeader } from "@/components/filters/TitleFilterHeader";
import { Loader } from "@/components/Loader";
import { useServerVersion } from "@/hooks/useServerVersion";
import { useTitleFilters } from "@/hooks/useTitleFilters";
import { useTitleSource } from "@/hooks/useTitleSource";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { SortByOption, sortOptionsFor } from "@/utils/atoms/filters";
import { nextStartIndex } from "@/utils/jellyfin/search";
import { fetchFilteredCollection } from "@/utils/library/collectionItems";
import { serverSortBy } from "@/utils/library/libraryItemsQuery";
import {
  fetchSuggestions,
  fetchTitles,
  sampleTitles,
} from "@/utils/library/localFilters";
import { resolveSortKey } from "@/utils/library/sortOption";

const COLLECTION_KINDS: BaseItemKind[] = ["Movie", "Series"];
const COLLECTION_FILTERS = [
  "kind",
  "genres",
  "years",
  "tags",
  "officialRatings",
  "filterBy",
] as const;

const CollectionLoader = () => (
  <View className='w-full h-full flex items-center justify-center'>
    <Loader />
  </View>
);

const page: React.FC = () => {
  const searchParams = useLocalSearchParams();
  const { collectionId } = searchParams as { collectionId: string };

  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const serverVersion = useServerVersion();
  const navigation = useNavigation();
  const { width: windowWidth } = useWindowDimensions();

  const { t } = useTranslation();

  const { data: collection, isLoading: isCollectionLoading } = useQuery({
    queryKey: ["collection", collectionId],
    queryFn: async () => {
      if (!api) return null;
      const response = await getLibraryApi(api).getItem({
        itemId: collectionId,
        userId: user?.Id,
      });
      const data = response.data;
      return data;
    },
    enabled: !!api && !!user?.Id && !!collectionId,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    navigation.setOptions({ title: collection?.Name || "" });
  }, [navigation, collection?.Name]);

  // A box set has no collection type, a view of a Shows library does. Its
  // display order is the sort it opens in, by date where it names none.
  const sortOptions = sortOptionsFor(collection?.CollectionType);
  const displayOrder = collection?.DisplayOrder as
    | keyof typeof SortByOption
    | undefined;
  const filters = useTitleFilters({
    id: collectionId,
    parentId: collectionId,
    kinds: COLLECTION_KINDS,
    offers: COLLECTION_FILTERS,
    sortOptions,
    defaultSortBy: resolveSortKey(
      (displayOrder && SortByOption[displayOrder]) || SortByOption.PremiereDate,
      sortOptions,
    ),
    enabled: !!collection,
  });
  const { request, details, key: filterKey, hasFilters } = filters;
  const source = useTitleSource();
  const [sortBy] = filters.sort.sortBy;
  const [sortOrder] = filters.sort.sortOrder;

  const fetchItems = useCallback(
    async ({
      pageParam,
    }: {
      pageParam: number;
    }): Promise<BaseItemDtoQueryResult | null> => {
      if (!source || !collection) return null;

      const list: LibraryApiGetItemsRequest = {
        userId: user?.Id,
        parentId: collectionId,
        limit: Platform.isTV ? 36 : 18,
        startIndex: pageParam,
        // Set one ordering at a time. As collections do not work with correctly with multiple.
        sortBy: [
          serverSortBy(sortBy, collection.CollectionType, serverVersion),
        ],
        sortOrder: [sortOrder],
        fields: [
          "ItemCounts",
          "PrimaryImageAspectRatio",
          "CanDelete",
          "MediaSourceCount",
        ],
        // true is needed for merged versions
        recursive: collection.Type !== "BoxSet",
        includeItemTypes: ["Movie", "Series", "Season"],
      };
      if (hasFilters && collection.Type === "BoxSet") {
        return fetchFilteredCollection(source, list, request, details);
      }

      return fetchTitles(source, {
        request: { ...list, ...request },
        details,
      });
    },
    [
      source,
      user?.Id,
      collection,
      collectionId,
      request,
      details,
      hasFilters,
      sortBy,
      sortOrder,
      serverVersion,
    ],
  );

  const itemsQueryKey = [
    "collection-items",
    collectionId,
    filterKey,
    // Which sort key goes to the server can depend on its version.
    serverVersion,
  ];
  const pagination = useInfiniteQuery({
    queryKey: itemsQueryKey,
    queryFn: fetchItems,
    getNextPageParam: (_lastPage, pages) => nextStartIndex(pages),
    initialPageParam: 0,
    enabled: !!api && !!user?.Id && !!collection,
  });

  const { data, fetchNextPage, hasNextPage, isLoading } = pagination;
  const count = data?.pages[0]?.TotalRecordCount;

  const suggestions = useCallback(async () => {
    if (!source || !collection) return [];
    const list: LibraryApiGetItemsRequest = {
      userId: user?.Id,
      parentId: collectionId,
      includeItemTypes: COLLECTION_KINDS,
    };
    // A collection is sorted by its links whatever is asked for, so the draw
    // is made here.
    if (collection.Type === "BoxSet") {
      const { Items } = await fetchFilteredCollection(
        source,
        list,
        request,
        details,
      );
      return sampleTitles(
        source,
        (Items ?? []).flatMap(({ Id }) => (Id ? [Id] : [])),
      );
    }
    return fetchSuggestions(source, {
      request: { ...list, recursive: true, ...request },
      details,
    });
  }, [source, collection, collectionId, user?.Id, request, details]);

  const flatData = useMemo(() => {
    return (
      (data?.pages.flatMap((p) => p?.Items).filter(Boolean) as BaseItemDto[]) ||
      []
    );
  }, [data]);

  const nrOfCols = posterGridColumns(windowWidth);
  const grid = useCardGrid({
    items: flatData,
    columns: nrOfCols,
    enableActionSheet: true,
  });

  if (Platform.isTV) {
    return (
      <TVCollectionContent
        collection={collection}
        flatData={flatData}
        pagination={pagination}
        resultKey={JSON.stringify(itemsQueryKey)}
        isLoading={isLoading || isCollectionLoading}
        filters={filters}
        count={count}
        fetchSuggestions={suggestions}
        loader={<CollectionLoader />}
      />
    );
  }

  if (isCollectionLoading) return <CollectionLoader />;
  if (!collection) return null;

  return (
    <>
      <FlashList
        ListEmptyComponent={
          <View className='flex flex-col items-center justify-center h-full'>
            {isLoading ? (
              <Loader />
            ) : (
              <Text className='font-bold text-xl text-neutral-500'>
                {t("search.no_results")}
              </Text>
            )}
          </View>
        }
        contentInsetAdjustmentBehavior='automatic'
        data={grid.data}
        renderItem={grid.renderItem}
        keyExtractor={grid.keyExtractor}
        numColumns={nrOfCols}
        onEndReached={() => {
          if (hasNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <TitleFilterHeader
            id={collectionId}
            filters={filters}
            count={count}
            chipInHeader
            fetchSuggestions={suggestions}
          />
        }
        contentContainerStyle={{ paddingBottom: 24 }}
        ItemSeparatorComponent={() => <View style={{ height: grid.rowGap }} />}
      />
      {grid.actionSheet}
    </>
  );
};

export default page;
