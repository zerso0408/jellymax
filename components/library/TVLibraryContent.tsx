import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getFilterApi } from "@jellyfin/sdk/lib/utils/api";
import { type UseInfiniteQueryResult, useQuery } from "@tanstack/react-query";
import { useFocusEffect, useNavigation } from "expo-router";
import { useAtomValue } from "jotai";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  FlatList,
  Platform,
  TVFocusGuideView,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { Loader } from "@/components/Loader";
import { TVLibraryTabs } from "@/components/library/TVLibraryTabs";
import {
  TVLibraryToolbar,
  type TVLibraryToolbarAction,
} from "@/components/library/TVLibraryToolbar";
import { TVFocusablePoster } from "@/components/tv";
import { packTVRows } from "@/components/tv/packTVRows";
import {
  TV_ALPHABET_RAIL_WIDTH,
  TVAlphabetRail,
} from "@/components/tv/TVAlphabetRail";
import { TVGridRetry } from "@/components/tv/TVGridRetry";
import { TVPosterCard } from "@/components/tv/TVPosterCard";
import { TVRowCardsWithEnd } from "@/components/tv/TVRowEndFocusGuide";
import { TV_LIBRARY_PANE_PADDING } from "@/constants/LibraryOverview";
import { useScaledTVPosterSizes } from "@/constants/TVPosterSizes";
import { getTVContentTop } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import type { FilterEntry } from "@/hooks/useDetailFilterEntries";
import { useFilterReset } from "@/hooks/useFilterReset";
import type { useLibraryTabs } from "@/hooks/useLibraryTabs";
import { useOfficialRatingOptions } from "@/hooks/useOfficialRatingOptions";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import type { SavedFilters } from "@/hooks/useSavedFilters";
import { useSuggestion } from "@/hooks/useSuggestion";
import {
  type TVGridPagination,
  useTVGridPaging,
} from "@/hooks/useTVGridPaging";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { useTVLibrarySheet } from "@/hooks/useTVLibrarySheet";
import { useTVSavedFilterSheet } from "@/hooks/useTVSavedFilterSheet";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import {
  type FilterByOption,
  type SortByOption,
  type SortOrderOption,
  sortOptionsFor,
  sortOrderOptions,
  type useFilterOptions,
} from "@/utils/atoms/filters";
import {
  type TVLibrarySheetGroup,
  type TVLibrarySheetState,
  tvLibrarySheetAtom,
} from "@/utils/atoms/tvLibrarySheet";
import type { TVOptionItem } from "@/utils/atoms/tvOptionModal";
import { ALPHABET } from "@/utils/jellyfin/alphabetJump";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import {
  ALL_OPTION,
  filterEntryGroup,
  filterSummary,
  toggled,
} from "@/utils/library/librarySheet";
import { libraryTabUsesFilterBar } from "@/utils/library/libraryTabs";
import { withSelectedRatings } from "@/utils/library/officialRatings";
import { defaultSortFor } from "@/utils/library/sortOption";
import { store } from "@/utils/store";

const TV_ITEM_GAP = 20;
const TV_HORIZONTAL_PADDING = 60;
const TV_PLAYLIST_SQUARE_SIZE = 180;
const TV_BOTTOM_PADDING = 60;
type TVSheetKind = "filters" | "sort" | "letters";

type FilterControl<T = string> = [T[], (selection: T[]) => void];

export interface TVLibraryEmbedding {
  width: number;
  height: number;
  /** Takes the buttons that belong in the pane's header. Must be stable. */
  setHeaderActions: (actions: TVLibraryToolbarAction[]) => void;
}

interface Props {
  libraryId: string;
  library: BaseItemDto | null | undefined;
  fromSeeAll?: string;
  ready: boolean;
  tabState: ReturnType<typeof useLibraryTabs>;
  flatData: BaseItemDto[];
  /** How many titles there are; unknown hides it. */
  count?: number | null;
  saved?: SavedFilters;
  fetchSuggestions?: () => Promise<BaseItemDto[]>;
  pagination: TVGridPagination &
    Pick<UseInfiniteQueryResult, "isLoading" | "isPlaceholderData">;
  resultKey: string;
  filters: {
    genres: FilterControl;
    years: FilterControl;
    tags: FilterControl;
    officialRatings: FilterControl;
    /** The filters described alike for the phone and the TV. */
    extra: FilterEntry[];
    sortBy: FilterControl<SortByOption>;
    sortOrder: FilterControl<SortOrderOption>;
    filterBy: FilterControl<FilterByOption>;
    options: ReturnType<typeof useFilterOptions>;
  };
  queue?: {
    shuffle: () => void;
    /** Only for a list whose order means something: a playlist. */
    playAll?: () => void;
  };
  openUpcoming?: () => void;
  jumpLetter: string | null;
  jumpTo?: (letter: string) => void;
  posterOpacity: number;
  /**
   * Set when the grid sits inside the Libraries tab's pane instead of on a
   * page of its own: the room it has, and what goes above its toolbar.
   */
  embedded?: TVLibraryEmbedding;
}

export function TVLibraryContent({
  libraryId,
  library,
  fromSeeAll,
  ready,
  tabState,
  flatData,
  count,
  saved,
  fetchSuggestions,
  pagination,
  resultKey,
  filters,
  queue,
  openUpcoming,
  jumpLetter,
  jumpTo,
  posterOpacity,
  embedded,
}: Props) {
  const { tabs, activeTab, setActiveTab } = tabState;
  const hasTabs = tabs.length > 1;
  const hasFilterBar = libraryTabUsesFilterBar(activeTab);
  const {
    isLoading,
    isFetching,
    hasNextPage,
    isFetchNextPageError,
    isPlaceholderData,
  } = pagination;
  const {
    genres: [selectedGenres, setGenres],
    years: [selectedYears, setYears],
    tags: [selectedTags, setTags],
    officialRatings: [selectedOfficialRatings, setOfficialRatings],
    extra: extraEntries,
    sortBy: [sortBy, setSortBy],
    sortOrder: [sortOrder, setSortOrder],
    filterBy: [filterBy, setFilter],
    options: generalFilters,
  } = filters;
  const sortOptions = sortOptionsFor(library?.CollectionType);
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const navigation = useNavigation();
  const typography = useScaledTVTypography();
  const posterSizes = useScaledTVPosterSizes();
  const { t } = useTranslation();
  const router = useRouter();
  const { openSheet } = useTVLibrarySheet();
  const { suggest, isLoading: isSuggesting } = useSuggestion(fetchSuggestions);
  const savedSheet = useTVSavedFilterSheet(saved);

  // When this library detail was opened from the home "See All" button, its
  // libraries stack is just [detail], so the default TV Back would exit to home.
  // Intercept Back (scoped to while this screen is focused via useFocusEffect) and
  // route to the library list instead, so the user can switch libraries. Normal
  // entries from the list keep their native pop-to-list behavior.
  useFocusEffect(
    useCallback(() => {
      if (fromSeeAll !== "true") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        router.replace("/(auth)/(tabs)/(libraries)");
        return true;
      });
      return () => sub.remove();
    }, [fromSeeAll, router]),
  );
  const { showItemActions } = useTVItemActionModal();

  // TV Filter queries
  const { data: tvGenreOptions } = useQuery({
    queryKey: ["filters", "Genres", "tvGenreFilter", libraryId],
    queryFn: async () => {
      if (!api) return [];
      const response = await getFilterApi(api).getQueryFiltersLegacy({
        userId: user?.Id,
        parentId: libraryId,
      });
      return response.data.Genres || [];
    },
    enabled: !!api && !!user?.Id && !!libraryId,
  });

  const { data: tvYearOptions } = useQuery({
    queryKey: ["filters", "Years", "tvYearFilter", libraryId],
    queryFn: async () => {
      if (!api) return [];
      const response = await getFilterApi(api).getQueryFiltersLegacy({
        userId: user?.Id,
        parentId: libraryId,
      });
      return response.data.Years || [];
    },
    enabled: !!api && !!user?.Id && !!libraryId,
  });

  const { data: tvTagOptions } = useQuery({
    queryKey: ["filters", "Tags", "tvTagFilter", libraryId],
    queryFn: async () => {
      if (!api) return [];
      const response = await getFilterApi(api).getQueryFiltersLegacy({
        userId: user?.Id,
        parentId: libraryId,
      });
      return response.data.Tags || [];
    },
    enabled: !!api && !!user?.Id && !!libraryId,
  });

  // If this See-All detail was deep-linked on top of the libraries index, collapse
  // the libraries stack to just this screen. Otherwise the stack is [index, detail],
  // which the native bottom tab reliably auto-pops back to the index (the detail
  // "bounces" to the library list ~0.5s after opening). With [detail] alone it stays
  // put, and Back is handled explicitly by the fromSeeAll interceptor above.
  const didCollapseRef = useRef(false);
  useEffect(() => {
    if (fromSeeAll !== "true" || didCollapseRef.current) return;
    const state = navigation.getState();
    if (state?.routes && state.routes.length > 1) {
      didCollapseRef.current = true;
      const top = state.routes[state.routes.length - 1];
      // Expo Router 58 resets to a complete state only: keep the stack's own.
      navigation.reset({
        ...state,
        index: 0,
        routes: [top],
      } as Parameters<typeof navigation.reset>[0]);
    }
  }, [navigation, fromSeeAll]);

  // The TV sheet's ratings; the phone chip reads the same query itself (see
  // OfficialRatingsFilterButton). A saved pick the server no longer lists
  // still filters the grid, so it stays among the choices, where it can be
  // taken back.
  const officialRatingOptions = useOfficialRatingOptions(
    libraryId,
    library?.CollectionType,
    !!library,
  );
  const officialRatings = useMemo(
    () =>
      withSelectedRatings(officialRatingOptions ?? [], selectedOfficialRatings),
    [officialRatingOptions, selectedOfficialRatings],
  );

  const renderTVItem = useCallback(
    (item: BaseItemDto, refSetter?: (node: ViewInstance | null) => void) => {
      const handlePress = () => {
        if (item.Type === "Playlist") {
          router.push({
            pathname: "/(auth)/(tabs)/(libraries)/[libraryId]",
            params: { libraryId: item.Id! },
          });
          return;
        }
        const navTarget = getItemNavigation(item, "(libraries)");
        router.push(navTarget as any);
      };

      // Special rendering for Playlist items (square thumbnails)
      if (item.Type === "Playlist") {
        const playlistImageUrl = getItemImageUrl(api, item, "primary", {
          width: TV_PLAYLIST_SQUARE_SIZE,
        });

        return (
          <View
            key={item.Id}
            style={{
              width: TV_PLAYLIST_SQUARE_SIZE,
              alignItems: "center",
            }}
          >
            <TVFocusablePoster
              onPress={handlePress}
              onLongPress={() => showItemActions(item)}
              refSetter={refSetter}
            >
              <View
                style={{
                  width: TV_PLAYLIST_SQUARE_SIZE,
                  aspectRatio: 1,
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: "#1a1a1a",
                }}
              >
                <Image
                  source={playlistImageUrl ? { uri: playlistImageUrl } : null}
                  style={{ width: "100%", height: "100%" }}
                  contentFit='cover'
                  cachePolicy='memory-disk'
                />
              </View>
            </TVFocusablePoster>
            <View style={{ marginTop: 12, alignItems: "center" }}>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: typography.callout,
                  color: "#FFFFFF",
                  textAlign: "center",
                }}
              >
                {item.Name}
              </Text>
            </View>
          </View>
        );
      }

      return (
        <TVPosterCard
          key={item.Id}
          item={item}
          orientation='vertical'
          onPress={handlePress}
          onLongPress={() => showItemActions(item)}
          width={posterSizes.poster}
          refSetter={refSetter}
        />
      );
    },
    [router, showItemActions, api, typography, posterSizes.poster],
  );

  // Filter bar reset and its visibility, shared with the phone's chips so sort and order can't be forgotten on one path (they
  // used to be reset on neither).
  const { hasActiveFilters, resetAllFilters } = useFilterReset(
    libraryId,
    defaultSortFor(library?.Type === "Playlist"),
  );

  // TV Filter options - with "All" option for clearable filters
  const tvGenreFilterOptions = useMemo(
    (): TVOptionItem<string>[] => [
      {
        label: t("library.filters.all"),
        value: "__all__",
        selected: selectedGenres.length === 0,
      },
      ...(tvGenreOptions || []).map((genre) => ({
        label: genre,
        value: genre,
        selected: selectedGenres.includes(genre),
      })),
    ],
    [tvGenreOptions, selectedGenres, t],
  );

  const tvYearFilterOptions = useMemo(
    (): TVOptionItem<string>[] => [
      {
        label: t("library.filters.all"),
        value: "__all__",
        selected: selectedYears.length === 0,
      },
      ...(tvYearOptions || []).map((year) => ({
        label: String(year),
        value: String(year),
        selected: selectedYears.includes(String(year)),
      })),
    ],
    [tvYearOptions, selectedYears, t],
  );

  const tvTagFilterOptions = useMemo(
    (): TVOptionItem<string>[] => [
      {
        label: t("library.filters.all"),
        value: "__all__",
        selected: selectedTags.length === 0,
      },
      ...(tvTagOptions || []).map((tag) => ({
        label: tag,
        value: tag,
        selected: selectedTags.includes(tag),
      })),
    ],
    [tvTagOptions, selectedTags, t],
  );

  const tvOfficialRatingFilterOptions = useMemo(
    (): TVOptionItem<string>[] => [
      {
        label: t("library.filters.all"),
        value: ALL_OPTION,
        selected: selectedOfficialRatings.length === 0,
      },
      ...officialRatings.map((rating) => ({
        label: rating,
        value: rating,
        selected: selectedOfficialRatings.includes(rating),
      })),
    ],
    [officialRatings, selectedOfficialRatings, t],
  );

  const tvSortByOptions = useMemo(
    (): TVOptionItem<SortByOption>[] =>
      sortOptions.map((option) => ({
        label: option.value,
        value: option.key,
        selected: sortBy[0] === option.key,
      })),
    [sortBy, sortOptions],
  );

  const tvSortOrderOptions = useMemo(
    (): TVOptionItem<SortOrderOption>[] =>
      sortOrderOptions.map((option) => ({
        label: option.value,
        value: option.key,
        selected: sortOrder[0] === option.key,
      })),
    [sortOrder],
  );

  const tvFilterByOptions = useMemo(
    (): TVOptionItem<string>[] => [
      {
        label: t("library.filters.all"),
        value: "__all__",
        selected: filterBy.length === 0,
      },
      ...generalFilters.map((option) => ({
        label: option.value,
        value: option.key,
        selected: filterBy.includes(option.key),
      })),
    ],
    [filterBy, generalFilters, t],
  );

  // TV: the filters, the sort and the letter jump each live in a sheet, so
  // the posters start right under one toolbar row.
  const [openTVSheet, setOpenTVSheet] = useState<TVSheetKind | null>(null);
  // The toolbar button a closed sheet hands the focus back to: each sheet is
  // opened by the action of the same name.
  const [tvFocusRequest, setTVFocusRequest] = useState<{
    key: TVSheetKind;
  } | null>(null);

  const tvFilterGroups = useMemo((): TVLibrarySheetGroup[] => {
    const all = t("library.filters.all");
    const labels = {
      all,
      count: (count: number) => t("library.filters.selected_count", { count }),
    };
    const group = (
      key: string,
      label: string,
      options: TVLibrarySheetGroup["options"],
      onSelect: (value: string) => void,
      multi = true,
    ): TVLibrarySheetGroup => ({
      key,
      label,
      options,
      onSelect,
      multi,
      summary: filterSummary(options, labels),
    });
    return [
      group("genres", t("library.filters.genres"), tvGenreFilterOptions, (v) =>
        setGenres(toggled(selectedGenres, v)),
      ),
      group("years", t("library.filters.years"), tvYearFilterOptions, (v) =>
        setYears(toggled(selectedYears, v)),
      ),
      group("tags", t("library.filters.tags"), tvTagFilterOptions, (v) =>
        setTags(toggled(selectedTags, v)),
      ),
      group(
        "officialRatings",
        t("library.filters.official_ratings"),
        tvOfficialRatingFilterOptions,
        (v) => setOfficialRatings(toggled(selectedOfficialRatings, v)),
      ),
      ...extraEntries.map((entry) => filterEntryGroup(entry, labels)),
      group(
        "filterBy",
        t("library.filters.filter_by"),
        tvFilterByOptions,
        // Through setFilter for "All" as well: it also clears what is saved
        // for this library, which the page puts back each time it regains
        // the focus, the moment this sheet closes included.
        (v) => setFilter(v === ALL_OPTION ? [] : [v as FilterByOption]),
        false,
      ),
    ];
  }, [
    t,
    tvGenreFilterOptions,
    tvYearFilterOptions,
    tvTagFilterOptions,
    tvOfficialRatingFilterOptions,
    tvFilterByOptions,
    extraEntries,
    selectedGenres,
    selectedYears,
    selectedTags,
    selectedOfficialRatings,
    setGenres,
    setYears,
    setTags,
    setOfficialRatings,
    setFilter,
  ]);

  const buildTVSheet = useCallback(
    (kind: TVSheetKind): NonNullable<TVLibrarySheetState> => {
      const onClose = () => {
        setOpenTVSheet(null);
        setTVFocusRequest({ key: kind });
      };
      const picked = (options: TVLibrarySheetGroup["options"]) =>
        options.find((option) => option.selected)?.label ?? "";
      if (kind === "filters") {
        return {
          title: t("library.filters.title"),
          groups: [...savedSheet.groups, ...tvFilterGroups],
          actions: savedSheet.actions,
          onReset: hasActiveFilters ? resetAllFilters : undefined,
          onClose,
        };
      }
      if (kind === "sort") {
        return {
          title: t("library.sort"),
          groups: [
            {
              key: "sortBy",
              label: t("library.filters.sort_by"),
              summary: picked(tvSortByOptions),
              options: tvSortByOptions,
              onSelect: (v) => setSortBy([v as SortByOption]),
            },
            {
              key: "sortOrder",
              label: t("library.filters.sort_order"),
              summary: picked(tvSortOrderOptions),
              options: tvSortOrderOptions,
              onSelect: (v) => setSortOrder([v as SortOrderOption]),
            },
          ],
          onClose,
        };
      }
      return {
        title: t("library.jump_to_letter"),
        groups: [
          {
            key: "letters",
            label: t("library.jump_to_letter"),
            summary: jumpLetter ?? "",
            compact: true,
            options: ALPHABET.map((letter) => ({
              label: letter,
              value: letter,
              selected: letter === jumpLetter,
            })),
            onSelect: (letter) => jumpTo?.(letter),
          },
        ],
        onClose,
      };
    },
    [
      t,
      tvFilterGroups,
      // The sheet of the saved filters is built from these two.
      saved?.saved,
      saved?.active,
      hasActiveFilters,
      resetAllFilters,
      tvSortByOptions,
      tvSortOrderOptions,
      setSortBy,
      setSortOrder,
      jumpLetter,
      jumpTo,
    ],
  );

  // Kept current while it is open, so a pick shows in the sheet at once.
  useEffect(() => {
    if (openTVSheet) store.set(tvLibrarySheetAtom, buildTVSheet(openTVSheet));
  }, [openTVSheet, buildTVSheet]);

  const showTVSheet = useCallback(
    (kind: TVSheetKind) => {
      setOpenTVSheet(kind);
      openSheet(buildTVSheet(kind));
    },
    [openSheet, buildTVSheet],
  );

  const isEmpty = flatData.length === 0;
  const tvActiveFilters = tvFilterGroups.filter((group) =>
    group.options.some(
      (option) => option.selected && option.value !== ALL_OPTION,
    ),
  );
  // What plays or picks from the list, rather than arranging it. In the pane
  // they stand in the header, on the line of the segments.
  const listActions: TVLibraryToolbarAction[] = [
    ...(queue?.playAll
      ? [
          {
            key: "play",
            icon: "play" as const,
            label: t("library.play_all"),
            onPress: queue.playAll,
            disabled: isEmpty,
          },
        ]
      : []),
    ...(queue
      ? [
          {
            key: "shuffle",
            icon: "shuffle" as const,
            // Short: the button has no room for "Zufallswiedergabe".
            label: t("library.shuffle"),
            onPress: queue.shuffle,
            disabled: isEmpty,
          },
        ]
      : []),
    ...(suggest
      ? [
          {
            key: "suggest",
            icon: "dice-outline" as const,
            label: t("library.suggest.button"),
            onPress: suggest,
            disabled: isEmpty || isSuggesting,
          },
        ]
      : []),
  ];
  // Handed over only when a button changes to the eye: their handlers are new
  // on every render, and the header's render comes back down here.
  const listActionsRef = useRef(listActions);
  listActionsRef.current = listActions;
  const setHeaderActions = embedded?.setHeaderActions;
  const headerActionsKey = hasFilterBar
    ? JSON.stringify(
        listActions.map(({ key, label, disabled }) => [key, label, disabled]),
      )
    : "";
  useEffect(() => {
    if (!setHeaderActions) return;
    setHeaderActions(
      headerActionsKey
        ? listActionsRef.current.map((action) => ({
            ...action,
            onPress: () =>
              listActionsRef.current
                .find(({ key }) => key === action.key)
                ?.onPress(),
          }))
        : [],
    );
  }, [setHeaderActions, headerActionsKey]);
  useEffect(() => () => setHeaderActions?.([]), [setHeaderActions]);

  const tvActions: TVLibraryToolbarAction[] = [
    ...(embedded ? [] : listActions),
    ...(openUpcoming
      ? [
          {
            key: "upcoming",
            icon: "calendar-outline" as const,
            label: t("upcoming.title"),
            onPress: openUpcoming,
          },
        ]
      : []),
    {
      key: "sort",
      icon: "swap-vertical" as const,
      label: t("library.sort"),
      onPress: () => showTVSheet("sort"),
    },
    {
      key: "filters",
      icon: "funnel-outline" as const,
      label:
        tvActiveFilters.length > 0
          ? t("library.filters.title_count", { count: tvActiveFilters.length })
          : t("library.filters.title"),
      onPress: () => showTVSheet("filters"),
    },
  ];

  // The letters stand down the right of the grid, in place of a sheet.
  const showRail = !!jumpTo;
  // In the Libraries pane the grid lines up with the pane's header above it.
  const tvHorizontalPadding = embedded
    ? TV_LIBRARY_PANE_PADDING
    : insets.left + TV_HORIZONTAL_PADDING;
  const listWidth =
    (embedded?.width ?? windowWidth) - (showRail ? TV_ALPHABET_RAIL_WIDTH : 0);
  const listHeight = embedded?.height ?? windowHeight;
  const contentTop = embedded ? 0 : getTVContentTop(insets.top);
  const rows = useMemo(
    () =>
      packTVRows(
        flatData,
        listWidth - 2 * tvHorizontalPadding,
        (item) =>
          item.Type === "Playlist"
            ? TV_PLAYLIST_SQUARE_SIZE
            : posterSizes.poster,
        TV_ITEM_GAP,
      ),
    [flatData, listWidth, tvHorizontalPadding, posterSizes.poster],
  );

  const readyResults = ready && !isLoading && !isPlaceholderData;
  const listRef = useRef<FlatList<(typeof rows)[number]>>(null);
  const previousResultKey = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (!readyResults || !listRef.current) return;
    if (
      previousResultKey.current !== undefined &&
      previousResultKey.current !== resultKey
    ) {
      listRef.current.scrollToOffset({ offset: 0, animated: false });
    }
    previousResultKey.current = resultKey;
  }, [readyResults, resultKey]);

  const { retry, ...pagingEvents } = useTVGridPaging(
    pagination,
    resultKey,
    flatData.length,
    readyResults,
  );

  if (!ready)
    return (
      <View className='w-full h-full flex items-center justify-center'>
        <Loader />
      </View>
    );

  const toolbarElement = (
    <TVLibraryToolbar
      // In the Libraries pane the name stands in the pane's header above.
      title={embedded ? undefined : (library?.Name ?? "")}
      // Its count too, but that one is of the whole library.
      count={embedded && tvActiveFilters.length === 0 ? null : count}
      tabs={
        hasTabs ? (
          <TVLibraryTabs
            tabs={tabs}
            activeTab={activeTab}
            onSelect={setActiveTab}
          />
        ) : undefined
      }
      actions={tvActions}
      actionsHidden={!hasFilterBar}
      focusRequest={tvFocusRequest}
      preferredFocus={!embedded}
      summary={tvActiveFilters
        .map((group) => `${group.label}: ${group.summary}`)
        .join("  ·  ")}
    />
  );

  return (
    // In the pane, left leads back to the libraries beside it.
    <TVFocusGuideView
      trapFocusLeft={!embedded}
      trapFocusRight
      style={{ flex: 1, width: "100%", flexDirection: "row" }}
    >
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(row) => row.items[0].Id!}
        renderItem={({ item: row }) => (
          <TVFocusGuideView
            // A short last row needs no autoFocus: its end guide sends a
            // press from past its end to its last card, where autoFocus
            // sent it to the first.
            autoFocus={
              Platform.OS === "ios" && !hasNextPage && rows.length === 1
            }
            style={{
              width: "100%",
              flexDirection: "row",
              // Left-aligned: a short row centred on its own stood indented
              // against the full rows above it.
              justifyContent: "flex-start",
              gap: TV_ITEM_GAP,
              overflow: "visible",
              opacity: posterOpacity,
            }}
          >
            {/* One shape for every row: a row that fills up keeps its
                cards mounted, only the guide after a short one goes. */}
            <TVRowCardsWithEnd
              items={row.items}
              render={renderTVItem}
              withEnd={row.isShortFinalRow}
            />
          </TVFocusGuideView>
        )}
        ItemSeparatorComponent={RowSeparator}
        ListHeaderComponent={toolbarElement}
        ListEmptyComponent={
          isLoading ? undefined : (
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
                paddingTop: 100,
              }}
            >
              <Text style={{ fontSize: typography.body, color: "#737373" }}>
                {t("library.no_results")}
              </Text>
            </View>
          )
        }
        // The loading indicator uses the same space as the bottom padding.
        ListFooterComponent={
          isFetchNextPageError ? (
            <TVGridRetry onRetry={retry} />
          ) : isFetching ? (
            <Loader style={{ height: TV_BOTTOM_PADDING }} />
          ) : undefined
        }
        removeClippedSubviews={false}
        initialNumToRender={3}
        maxToRenderPerBatch={2}
        windowSize={5}
        // The TV list's unstyled focus wrapper gives a flexed list zero height.
        style={{ height: listHeight, width: listWidth }}
        contentInsetAdjustmentBehavior='never'
        contentContainerStyle={{
          paddingTop: contentTop,
          paddingBottom: insets.bottom + (isFetching ? 0 : TV_BOTTOM_PADDING),
          paddingHorizontal: tvHorizontalPadding,
        }}
        {...pagingEvents}
      />
      {showRail && (
        <View style={{ paddingTop: contentTop }}>
          <TVAlphabetRail
            active={jumpLetter}
            onSelect={jumpTo}
            height={listHeight - contentTop - insets.bottom}
          />
        </View>
      )}
    </TVFocusGuideView>
  );
}

const RowSeparator = () => <View style={{ height: TV_ITEM_GAP }} />;

export function TVLibraryNotFound() {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  return (
    <Text style={{ fontSize: typography.body, color: "#737373" }}>
      {t("not_found.title")}
    </Text>
  );
}
