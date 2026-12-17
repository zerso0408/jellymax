import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { useAtomValue } from "jotai";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions, View } from "react-native";
import type { CardData } from "@/components/cards/CardData";
import { posterGridColumns } from "@/components/cards/posterGridColumns";
import { useCardGrid } from "@/components/cards/useCardGrid";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { SearchSortMenu } from "@/components/search/SearchSortMenu";
import {
  LIBRARY_SORTS,
  type LibrarySort,
  type SortOrder,
  sortLibraryResults,
} from "@/components/search/searchSort";
import { HOME_SECTION_PAGE_MAX_ITEMS } from "@/constants/HomeLayout";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  type HomeSectionPage as HomeSectionPageType,
  homeSectionPageAtom,
} from "@/utils/atoms/homeSection";

/** Lower case and without accents, so "amelie" finds "Amélie". */
const fold = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Whether an item answers the search, by its own name or its series'. */
export const matchesSectionSearch = (item: BaseItemDto, query: string) => {
  const wanted = fold(query.trim());
  if (!wanted) return true;
  return [item.Name, item.SeriesName, item.OriginalTitle, item.Album].some(
    (field) => field && fold(field).includes(wanted),
  );
};

/** The way a sort runs when it is picked: names A to Z, the rest newest first. */
const naturalOrder = (sort: LibrarySort): SortOrder =>
  sort === "Name" ? "asc" : "desc";

/**
 * A home row on its own page: every title it holds in a grid, with a search
 * in the header and the sorts of the Library search. "Default" keeps the
 * row's own order.
 */
export const HomeSectionPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation();
  const section = useAtomValue(homeSectionPageAtom);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<LibrarySort>("Relevance");
  const [order, setOrder] = useState<SortOrder>("desc");
  const listRef = useRef<FlashListRef<CardData>>(null);

  // A new order or search starts at the top: the list would otherwise keep
  // the title that was in view and land somewhere in the middle.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [search, sort, order]);

  const pageSize = Math.max(1, section?.pageSize ?? 1);
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: [...(section?.queryKey ?? []), "section-page"],
      queryFn: ({ pageParam = 0, ...context }) =>
        section!.queryFn({
          ...context,
          queryKey: section!.queryKey as unknown[],
          pageParam,
        } as Parameters<HomeSectionPageType["queryFn"]>[0]),
      getNextPageParam: (lastPage, allPages) => {
        if (lastPage.length < pageSize) return undefined;
        const loaded = allPages.reduce((sum, page) => sum + page.length, 0);
        return loaded >= HOME_SECTION_PAGE_MAX_ITEMS ? undefined : loaded;
      },
      initialPageParam: 0,
      enabled: !!section,
      staleTime: 60 * 1000,
    });

  // The search and the sorts work on the whole row, so it all loads. Keyed on
  // the pages loaded too: a quick answer can come back before the list ever
  // renders as fetching, and the next page would never be asked for.
  const pagesLoaded = data?.pages.length ?? 0;
  useEffect(() => {
    if (pagesLoaded > 0 && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [pagesLoaded, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const items = useMemo(() => {
    const seen = new Set<string>();
    const all: BaseItemDto[] = [];
    for (const item of data?.pages.flat() ?? []) {
      if (!item.Id || seen.has(item.Id)) continue;
      seen.add(item.Id);
      all.push(item);
    }
    return all;
  }, [data]);

  const shown = useMemo(
    () =>
      sortLibraryResults(
        items.filter((item) => matchesSectionSearch(item, search)),
        sort,
        order,
      ) ?? [],
    [items, search, sort, order],
  );

  const wide = section?.orientation === "horizontal";
  const posterColumns = posterGridColumns(width);
  const columns = wide
    ? Math.max(1, Math.round(posterColumns / 2))
    : posterColumns;
  const grid = useCardGrid({
    items: shown,
    columns,
    kind: wide ? "wide" : "portrait",
    enableActionSheet: true,
  });

  useLayoutEffect(() => {
    navigation.setOptions({
      title: section?.title ?? "",
      headerSearchBarOptions: {
        placeholder: section
          ? t("home.section_page.search_placeholder", { title: section.title })
          : t("search.search"),
        onChangeText: (event: { nativeEvent: { text: string } }) =>
          setSearch(event.nativeEvent.text),
        hideWhenScrolling: false,
        autoFocus: false,
        textColor: "#fff",
        hintTextColor: "#fff",
        headerIconColor: "#fff",
      },
    });
  }, [navigation, section, t]);

  const sorts = useMemo(
    () =>
      LIBRARY_SORTS.map((value) => ({
        value,
        label:
          value === "Relevance"
            ? t("home.section_page.sort_default")
            : t(`search.library_sort.${value}`),
      })),
    [t],
  );

  if (!section) {
    return (
      <View className='flex-1 items-center justify-center'>
        <Text className='text-neutral-500'>{t("home.no_items")}</Text>
      </View>
    );
  }

  return (
    <View className='flex-1'>
      <FlashList
        ref={listRef}
        testID='home-section-grid'
        contentInsetAdjustmentBehavior='automatic'
        keyboardDismissMode='on-drag'
        data={grid.data}
        renderItem={grid.renderItem}
        keyExtractor={grid.keyExtractor}
        numColumns={columns}
        extraData={columns}
        maintainVisibleContentPosition={{ disabled: true }}
        contentContainerStyle={{
          paddingBottom: 120,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        ItemSeparatorComponent={() => <View style={{ height: grid.rowGap }} />}
        ListHeaderComponent={
          <View className='flex-row items-center justify-between px-4 pt-2 pb-1'>
            <Text
              className='text-neutral-400 text-sm'
              testID='home-section-count'
            >
              {isLoading
                ? ""
                : t("library.item_count", {
                    count: shown.length,
                    formatted: shown.length.toLocaleString(i18n.language),
                  })}
            </Text>
            <SearchSortMenu
              sorts={sorts}
              sort={sort}
              onSort={(value) => {
                setSort(value);
                setOrder(naturalOrder(value));
              }}
              order={sort === "Relevance" ? undefined : order}
              onOrder={setOrder}
              t={t}
            />
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View className='py-16'>
              <Loader />
            </View>
          ) : (
            <View className='items-center py-16'>
              <Text className='text-neutral-500'>
                {search ? t("search.no_results") : t("home.no_items")}
              </Text>
            </View>
          )
        }
      />
      {grid.actionSheet}
    </View>
  );
};
