import {
  type BaseItemDto,
  ItemSortBy,
  SortOrder,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { useAtomValue } from "jotai";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Platform, View } from "react-native";
import { InfiniteScrollingCollectionList } from "@/components/home/InfiniteScrollingCollectionList";
import { Loader } from "@/components/Loader";
import {
  LIBRARY_HEADER_SEGMENT_WIDTH,
  LIBRARY_OVERVIEW_PAGE_SIZE,
} from "@/constants/LibraryOverview";
import { TAB_HEIGHT } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import { useLibraryPlayQueue } from "@/hooks/useLibraryPlayQueue";
import { useLibraryTabs } from "@/hooks/useLibraryTabs";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useServerVersion } from "@/hooks/useServerVersion";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { useSuggestion } from "@/hooks/useSuggestion";
import { useTitleSource } from "@/hooks/useTitleSource";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import {
  buildLibraryItemsQuery,
  isQueueableLibrary,
  type LibraryItemsFilter,
} from "@/utils/library/libraryItemsQuery";
import {
  fetchLibraryRecommendations,
  getLibraryOverviewSections,
  type LibraryOverviewSection,
  libraryHasOverview,
} from "@/utils/library/libraryOverview";
import {
  LIBRARY_TAB_LABEL_KEYS,
  type LibraryTab,
} from "@/utils/library/libraryTabs";
import { fetchSuggestions } from "@/utils/library/localFilters";
import { LibraryGenres } from "./LibraryGenres";
import { LibraryHeaderActions } from "./LibraryHeaderActions";
import { LibraryModeSwitch } from "./LibraryModeSwitch";

type SeeAll = { sortBy: SortByOption; sortOrder: SortOrderOption };
/** How "Browse" opens: a row's sort, or a genre from the Genres row. */
export type LibraryListParams = Partial<SeeAll> & { genre?: string };
type Mode =
  | { kind: "overview" }
  | { kind: "all"; seeAll?: LibraryListParams; tab: LibraryTab };

interface Props {
  libraryId: string;
  /**
   * The library's full list, the route's own page: handed in, since that page
   * is the route that draws this one.
   */
  renderList: (props: {
    key: string;
    params: { libraryId: string } & LibraryListParams;
    listHeader?: ReactNode;
    /** The tab the switch picked: the list then has no tab chips of its own. */
    tab?: LibraryTab;
  }) => ReactNode;
}

/**
 * A library's own page on the phone, opened from the Libraries list: its
 * recommended rows, with a switch to browse its full list. A library with no
 * rows (collections, playlists) is its full list alone.
 */
export const LibraryHome: React.FC<Props> = ({ libraryId, renderList }) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // The list page's own query, prefetched by the Libraries list.
  const { data: library, isLoading } = useQuery({
    queryKey: ["library", libraryId],
    queryFn: async () =>
      (
        await getLibraryApi(api!).getItem({
          itemId: libraryId,
          userId: user?.Id,
        })
      ).data,
    enabled: !!api && !!user?.Id && !!libraryId,
    staleTime: 60 * 1000,
  });

  const [mode, setMode] = useState<Mode>({ kind: "overview" });
  const hasOverview = !!library && libraryHasOverview(library);
  // Collections and playlists join Recommended and Browse in the switch. The
  // counts behind them are the list's own queries, shared through the cache.
  const { tabs } = useLibraryTabs(library);
  const showsAll = !hasOverview || mode.kind === "all";

  useEffect(() => {
    navigation.setOptions({ title: library?.Name ?? "" });
  }, [navigation, library?.Name]);

  // The rows offer the header buttons of the full list, over the whole
  // library: the same buttons on both sides of the switch keep the title
  // where it is.
  const router = useRouter();
  const serverVersion = useServerVersion();
  const source = useTitleSource();
  const wholeLibrary = useMemo(
    (): LibraryItemsFilter | null =>
      library
        ? {
            userId: user?.Id,
            libraryId,
            libraryType: library.Type,
            collectionType: library.CollectionType,
            sortBy: ItemSortBy.SortName,
            sortOrder: SortOrder.Ascending,
            filterBy: [],
            genres: [],
            officialRatings: [],
            years: [],
            tags: [],
            serverVersion,
          }
        : null,
    [library, libraryId, user?.Id, serverVersion],
  );
  const { shuffle, isStarting } = useLibraryPlayQueue(wholeLibrary);
  const { suggest, isLoading: isSuggesting } = useSuggestion(
    source && wholeLibrary
      ? () =>
          fetchSuggestions(source, {
            request: buildLibraryItemsQuery(wholeLibrary),
            details: {},
          })
      : undefined,
  );
  const showUpcoming = library?.CollectionType === "tvshows";
  const canQueue = !!library && isQueueableLibrary(library.CollectionType);
  useEffect(() => {
    if (showsAll) return;
    navigation.setOptions({
      headerRight: () => (
        <LibraryHeaderActions
          onUpcoming={
            showUpcoming
              ? () =>
                  router.push({
                    pathname: "/(auth)/(tabs)/(libraries)/upcoming",
                    params: { parentId: libraryId },
                  } as any)
              : undefined
          }
          onShuffle={canQueue ? shuffle : undefined}
          queueDisabled={isStarting}
          onSuggest={suggest}
          suggestDisabled={isSuggesting}
        />
      ),
    });
  }, [
    showsAll,
    navigation,
    showUpcoming,
    router,
    libraryId,
    canQueue,
    shuffle,
    isStarting,
    suggest,
    isSuggesting,
  ]);

  const sections = useMemo(
    () => (library ? getLibraryOverviewSections(library) : []),
    [library],
  );

  const renderSection = useCallback(
    ({ item: section }: { item: LibraryOverviewSection }) => {
      if (!library?.Id) return null;
      return (
        <OverviewSection
          library={library}
          section={section}
          onBrowse={(seeAll) => setMode({ kind: "all", seeAll, tab: "items" })}
        />
      );
    },
    [library],
  );

  const segments = [
    ...(hasOverview
      ? [{ key: "overview", label: t("library.overview.title") }]
      : []),
    { key: "items", label: t("library.overview.all") },
    ...tabs
      .filter((tab) => tab !== "items")
      .map((tab) => ({ key: tab, label: t(LIBRARY_TAB_LABEL_KEYS[tab]) })),
  ];
  const selectedTab: LibraryTab = mode.kind === "all" ? mode.tab : "items";
  const selected = showsAll ? selectedTab : "overview";
  const pickMode = (key: string) =>
    setMode(
      key === "overview"
        ? { kind: "overview" }
        : { kind: "all", tab: key as LibraryTab },
    );
  // Beside the app's sidebar the header has room: the switch goes up
  // there, as in Apple's TV app, rather than taking a row of the page. After
  // the frame's own header effect, which clears the title on an iPad.
  const { hasSidebar } = useSidebarPane();
  const switchInHeader = hasSidebar && segments.length > 1;
  // Without the switch a browser's header names the library, as the tab's
  // page is titled "Library" itself; an iPad's keeps clear.
  const plainTitle = Platform.OS === "web" ? (library?.Name ?? "") : "";
  useEffect(() => {
    if (Platform.OS === "web" && hasSidebar && !switchInHeader)
      navigation.setOptions({ headerTitle: plainTitle });
  }, [hasSidebar, switchInHeader, plainTitle, navigation]);
  useEffect(() => {
    if (!switchInHeader) return;
    navigation.setOptions({
      headerTitle: () => (
        <LibraryModeSwitch
          compact
          width={segments.length * LIBRARY_HEADER_SEGMENT_WIDTH}
          segments={segments}
          selected={selected}
          onSelect={pickMode}
        />
      ),
    });
  });
  useEffect(
    () =>
      switchInHeader
        ? () => navigation.setOptions({ headerTitle: plainTitle })
        : undefined,
    [switchInHeader, plainTitle, navigation],
  );

  if (isLoading) {
    return (
      <View className='flex-1 items-center justify-center'>
        <Loader />
      </View>
    );
  }

  const header =
    segments.length > 1 && !switchInHeader ? (
      <View className='pb-2'>
        <LibraryModeSwitch
          segments={segments}
          selected={selected}
          onSelect={pickMode}
        />
      </View>
    ) : undefined;

  if (showsAll) {
    const seeAll = mode.kind === "all" ? mode.seeAll : undefined;
    return renderList({
      key: `${libraryId}|${JSON.stringify(seeAll ?? {})}`,
      params: { libraryId, ...seeAll },
      listHeader: header,
      tab: segments.length > 1 ? selectedTab : undefined,
    });
  }

  return (
    <FlatList
      data={sections}
      keyExtractor={(section) => section.id}
      renderItem={renderSection}
      ListHeaderComponent={header}
      contentInsetAdjustmentBehavior='automatic'
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingBottom: TAB_HEIGHT + insets.bottom + 24,
        gap: 24,
      }}
    />
  );
};

/** One of the overview's rows; a title that opens the list browses there. */
const OverviewSection: React.FC<{
  library: BaseItemDto;
  section: LibraryOverviewSection;
  onBrowse: (params: LibraryListParams) => void;
}> = ({ library, section, onBrowse }) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();

  if (section.id === "recommendations") {
    return <LibraryRecommendations libraryId={library.Id!} />;
  }
  if (section.id === "genres") {
    return (
      <LibraryGenres
        library={library}
        onPressGenre={(genre) => onBrowse({ genre })}
      />
    );
  }
  const { seeAll } = section;
  return (
    <InfiniteScrollingCollectionList
      title={t(section.titleKey)}
      orientation={section.orientation}
      queryKey={["library-overview", library.Id, section.id, user?.Id]}
      queryFn={({ pageParam }) =>
        section.fetch({
          api: api!,
          userId: user!.Id!,
          libraryId: library.Id!,
          startIndex: pageParam,
        })
      }
      pageSize={LIBRARY_OVERVIEW_PAGE_SIZE}
      enabled={!!api && !!user?.Id}
      hideIfEmpty
      // The title opens the full list, as Home's rows open theirs.
      onPressTitle={seeAll ? () => onBrowse(seeAll) : undefined}
    />
  );
};

/** The "Because you watched" rows, as many as the server answers. */
const LibraryRecommendations: React.FC<{ libraryId: string }> = ({
  libraryId,
}) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();

  const { data } = useQuery({
    queryKey: ["library-overview", libraryId, "recommendations", user?.Id],
    queryFn: () =>
      fetchLibraryRecommendations({
        api: api!,
        userId: user!.Id!,
        libraryId,
      }),
    enabled: !!api && !!user?.Id,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <View style={{ gap: 24 }}>
      {data?.map((recommendation) => (
        <InfiniteScrollingCollectionList
          key={recommendation.key}
          title={t(recommendation.titleKey, { name: recommendation.name })}
          queryKey={[
            "library-overview",
            libraryId,
            "recommendation",
            recommendation.key,
            user?.Id,
          ]}
          queryFn={async ({ pageParam }) =>
            pageParam > 0 ? [] : recommendation.items
          }
          pageSize={recommendation.items.length}
          hideIfEmpty
        />
      ))}
    </View>
  );
};
