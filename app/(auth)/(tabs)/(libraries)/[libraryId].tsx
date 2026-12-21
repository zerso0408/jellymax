import { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  BaseItemDtoQueryResult,
  ItemFilter,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getFilterApi, getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import {
  keepPreviousData,
  useInfiniteQuery,
  useIsFetching,
  useQuery,
} from "@tanstack/react-query";
import {
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useAtom } from "jotai";
import React, {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  FlatList,
  Platform,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import type { CardData } from "@/components/cards/CardData";
import { posterGridColumns } from "@/components/cards/posterGridColumns";
import { useCardGrid } from "@/components/cards/useCardGrid";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Text } from "@/components/common/Text";
import { FilterButton } from "@/components/filters/FilterButton";
import { FilterMenuSheet } from "@/components/filters/FilterMenuSheet";
import { OfficialRatingsFilterButton } from "@/components/filters/OfficialRatingsFilterButton";
import { SavedFilterChip } from "@/components/filters/SavedFilterChip";
import { Loader } from "@/components/Loader";
import { type ActiveFilter } from "@/components/library/ActiveFilterChips";
import { AlphabetRail } from "@/components/library/AlphabetRail";
import { LibraryHome } from "@/components/library/LibraryHome";
import { LibraryPlayButtons } from "@/components/library/LibraryPlayButtons";
import { LibraryResultsBar } from "@/components/library/LibraryResultsBar";
import { LibraryTabChip } from "@/components/library/LibraryTabChip";
import {
  TVLibraryContent,
  type TVLibraryEmbedding,
  TVLibraryNotFound,
} from "@/components/library/TVLibraryContent";
import { TAB_HEIGHT } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import {
  type FilterEntry,
  useDetailFilterEntries,
} from "@/hooks/useDetailFilterEntries";
import { useFilterReset } from "@/hooks/useFilterReset";
import { useLanguageFilters } from "@/hooks/useLanguageFilters";
import { useLibraryFilters } from "@/hooks/useLibraryFilters";
import { useLibraryPlayQueue } from "@/hooks/useLibraryPlayQueue";
import { useLibraryTabs } from "@/hooks/useLibraryTabs";
import { useOrientation } from "@/hooks/useOrientation";
import { useRemoveFromPlaylist } from "@/hooks/usePlaylistMutations";
import { useRefreshLibraryOnFocus } from "@/hooks/useRefreshLibraryOnFocus";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { useServerVersion } from "@/hooks/useServerVersion";
import { useSuggestion } from "@/hooks/useSuggestion";
import { useTitleSource } from "@/hooks/useTitleSource";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import {
  audioLanguageFilterAtom,
  audioLanguagePreferenceAtom,
  detailFilterAtom,
  detailFilterPreferenceAtom,
  FilterByOption,
  FilterByPreferenceAtom,
  filterByAtom,
  filterOwnerAtom,
  genreFilterAtom,
  genrePreferenceAtom,
  getDetailFilterPreference,
  getFilterByPreference,
  getMultiFilterPreference,
  getSortByPreference,
  getSortOrderPreference,
  officialRatingFilterAtom,
  officialRatingPreferenceAtom,
  SortByOption,
  SortOrderOption,
  sortByAtom,
  sortByPreferenceAtom,
  sortOptionsFor,
  sortOrderAtom,
  sortOrderPreferenceAtom,
  subtitleLanguageFilterAtom,
  subtitleLanguagePreferenceAtom,
  tagPreferenceAtom,
  tagsFilterAtom,
  useFilterOptions,
  yearFilterAtom,
  yearPreferenceAtom,
} from "@/utils/atoms/filters";
import {
  alphabetBeforeParams,
  alphabetJumpParams,
  jumpStart,
  type ListWindow,
  letterOfTitle,
  nextWindow,
  previousWindow,
} from "@/utils/jellyfin/alphabetJump";
import { describeValueShape, isJellyfinId } from "@/utils/jellyfin/itemId";
import {
  getLanguageFilterLabel,
  withSelectedLanguages,
} from "@/utils/jellyfin/languageFilters";
import { supportsNameBounds } from "@/utils/jellyfin/serverVersion";
import {
  type DetailFilters,
  detailFilterKinds,
  detailFiltersKey,
} from "@/utils/library/detailFilters";
import {
  buildLibraryItemsQuery,
  isQueueableLibrary,
  type LibraryItemsFilter,
  libraryLanguageOptions,
} from "@/utils/library/libraryItemsQuery";
import {
  getLibraryTabFilters,
  getLibraryTabQuery,
  isLibraryTabCountQueryKey,
  type LibraryTab,
  libraryTabUsesFilterBar,
} from "@/utils/library/libraryTabs";
import { fetchSuggestions, fetchTitles } from "@/utils/library/localFilters";
import type { FilterPicks } from "@/utils/library/savedFilters";
import {
  defaultSortFor,
  shouldSelectPlaylistDefault,
} from "@/utils/library/sortOption";
import { writeToLog } from "@/utils/log";

/** Items per request of the grid; more load as the list is scrolled. */
const PAGE_SIZE = 36;
const OUTGOING_LIST_OPACITY = 0.4;
/**
 * The room between the phone list's header and its first row. The filter bar
 * brings it as its own padding; a tab without one has to leave it itself.
 */
const LIST_HEADER_GAP = 16;
/** The bar of chips: close under what is above it, a little more below. */
const FILTER_BAR_PADDING_TOP = 4;
const FILTER_BAR_PADDING_BOTTOM = 10;
/** How far a scroll has to go, in points, to bring the bar back or take it away. */
const FLOATING_BAR_SCROLL_DELTA = 6;
const FLOATING_BAR_ANIMATION_MS = 180;
/** Room above a jump's first row for the chips that float over the list. */
const JUMP_LANDING_GAP = 56;

export interface LibraryPageParams {
  libraryId: string;
  sortBy?: string;
  sortOrder?: string;
  filterBy?: string;
  fromSeeAll?: string;
  /** A genre to open the list on, from the overview's Genres row. */
  genre?: string;
}

/**
 * A library's full list. The route reads its params from the link; the
 * Libraries tab shows the same list on its own page, TV in its pane, the
 * phone under its library bar, and hands them in.
 */
export const LibraryPage = ({
  params,
  embedded,
  listHeader,
  tab: switchedTab,
}: {
  params?: LibraryPageParams;
  embedded?: TVLibraryEmbedding;
  /** The phone's: drawn above the tabs, and scrolled with the list. */
  listHeader?: ReactNode;
  /**
   * The tab picked in the library page's switch, which then offers the tabs
   * in place of the chips here.
   */
  tab?: LibraryTab;
} = {}) => {
  const routeParams = useLocalSearchParams() as unknown as LibraryPageParams;
  const searchParams = params ?? routeParams;
  const { libraryId, fromSeeAll } = searchParams;

  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const { width: windowWidth } = useWindowDimensions();

  const [selectedGenres, setSelectedGenres] = useAtom(genreFilterAtom);
  const [selectedOfficialRatings, setSelectedOfficialRatings] = useAtom(
    officialRatingFilterAtom,
  );
  const [selectedYears, setSelectedYears] = useAtom(yearFilterAtom);
  const [selectedTags, setSelectedTags] = useAtom(tagsFilterAtom);
  const [selectedAudioLanguages, setSelectedAudioLanguages] = useAtom(
    audioLanguageFilterAtom,
  );
  const [selectedSubtitleLanguages, setSelectedSubtitleLanguages] = useAtom(
    subtitleLanguageFilterAtom,
  );
  const [selectedDetails, setSelectedDetails] = useAtom(detailFilterAtom);
  const [sortBy, _setSortBy] = useAtom(sortByAtom);
  const [filterBy, _setFilterBy] = useAtom(filterByAtom);
  const [sortOrder, _setSortOrder] = useAtom(sortOrderAtom);
  const [filterOwner, setFilterOwner] = useAtom(filterOwnerAtom);
  // What the item query runs on. The atoms above are shared with every other
  // library screen and only hold this library's selection once the focus
  // effect below has written it, so the query waits for that instead of
  // fetching with whatever they held before. Covered by
  // hooks/useLibraryFilters.test.tsx.
  const ownFilters = useLibraryFilters(libraryId);
  const [sortByPreference, setSortByPreference] = useAtom(sortByPreferenceAtom);
  const [filterByPreference, setFilterByPreference] = useAtom(
    FilterByPreferenceAtom,
  );
  const [sortOrderPreference, setOrderByPreference] = useAtom(
    sortOrderPreferenceAtom,
  );
  const [genrePreference, setGenrePreference] = useAtom(genrePreferenceAtom);
  const [officialRatingPreference, setOfficialRatingPreference] = useAtom(
    officialRatingPreferenceAtom,
  );
  const [yearPreference, setYearPreference] = useAtom(yearPreferenceAtom);
  const [tagPreference, setTagPreference] = useAtom(tagPreferenceAtom);
  const [audioLanguagePreference, setAudioLanguagePreference] = useAtom(
    audioLanguagePreferenceAtom,
  );
  const [subtitleLanguagePreference, setSubtitleLanguagePreference] = useAtom(
    subtitleLanguagePreferenceAtom,
  );

  const [detailPreference, setDetailPreference] = useAtom(
    detailFilterPreferenceAtom,
  );

  const { orientation } = useOrientation();

  // Fallback refresh for newly added content when returning to the library
  // (primary path is the LibraryChanged WebSocket event).
  useRefreshLibraryOnFocus();

  const { t } = useTranslation();
  const router = useRouter();

  // The "See All" params describe how to open the screen, not a state to hold:
  // once applied, a reset (or any later run of this effect) has to be free to
  // move away from them, so they only win on the run that first sees them.
  const appliedUrlParamsRef = useRef<string | null>(null);
  // What a library with no saved sort opens on. A playlist keeps the order its
  // owner arranged, see buildLibraryItemsQuery; it is only known once the
  // library has loaded, so the focus effect reads it from a ref.
  const defaultSortRef = useRef<SortByOption>(SortByOption.SortName);

  // Restoring on focus rather than on mount: every filter atom is global and
  // shared by all library screens, so a sibling library that mounts on top
  // overwrites them. The stack keeps this screen mounted, so a mount effect
  // never runs again and the wrong library's filters stay applied.
  useFocusEffect(
    useCallback(() => {
      const urlParamsKey = `${searchParams.sortBy ?? ""}|${
        searchParams.sortOrder ?? ""
      }|${searchParams.filterBy ?? ""}|${searchParams.genre ?? ""}`;
      const urlParamsAreNew = appliedUrlParamsRef.current !== urlParamsKey;
      appliedUrlParamsRef.current = urlParamsKey;

      const urlSortBy = urlParamsAreNew
        ? (searchParams.sortBy as SortByOption | undefined)
        : undefined;
      const urlSortOrder = urlParamsAreNew
        ? (searchParams.sortOrder as SortOrderOption | undefined)
        : undefined;
      const urlFilterBy = urlParamsAreNew
        ? (searchParams.filterBy as FilterByOption | undefined)
        : undefined;

      // Apply sortOrder: URL param > saved preference > default
      if (
        urlSortOrder &&
        Object.values(SortOrderOption).includes(urlSortOrder)
      ) {
        _setSortOrder([urlSortOrder]);
      } else {
        const sop = getSortOrderPreference(libraryId, sortOrderPreference);
        _setSortOrder([sop || SortOrderOption.Ascending]);
      }

      // Apply sortBy: URL param > saved preference > default
      if (urlSortBy && Object.values(SortByOption).includes(urlSortBy)) {
        _setSortBy([urlSortBy]);
      } else {
        const obp = getSortByPreference(libraryId, sortByPreference);
        _setSortBy([obp || defaultSortRef.current]);
      }

      // Apply filterBy: URL param > saved preference > default
      if (urlFilterBy && Object.values(FilterByOption).includes(urlFilterBy)) {
        _setFilterBy([urlFilterBy]);
      } else {
        const fp = getFilterByPreference(libraryId, filterByPreference);
        _setFilterBy(fp ? [fp] : []);
      }

      // A genre picked in the overview is saved as the library's genre
      // filter, as one picked in the filter sheet: held only in the atom, the
      // refocus after a title's page would put the saved one back. Saving
      // runs this effect again, which then reads it from the memory below.
      const urlGenre = urlParamsAreNew ? searchParams.genre : undefined;
      if (urlGenre) {
        setGenrePreference({ ...genrePreference, [libraryId]: [urlGenre] });
        setSelectedGenres([urlGenre]);
      } else {
        // Ratings / years / tags / languages have no params, only the
        // per-library memory.
        setSelectedGenres(getMultiFilterPreference(libraryId, genrePreference));
      }
      setSelectedOfficialRatings(
        getMultiFilterPreference(libraryId, officialRatingPreference),
      );
      setSelectedYears(getMultiFilterPreference(libraryId, yearPreference));
      setSelectedTags(getMultiFilterPreference(libraryId, tagPreference));
      setSelectedAudioLanguages(
        getMultiFilterPreference(libraryId, audioLanguagePreference),
      );
      setSelectedSubtitleLanguages(
        getMultiFilterPreference(libraryId, subtitleLanguagePreference),
      );

      setSelectedDetails(
        getDetailFilterPreference(libraryId, detailPreference),
      );

      // Last, and in the same batch: from here on the atoms are this library's.
      setFilterOwner(libraryId);
    }, [
      libraryId,
      sortOrderPreference,
      sortByPreference,
      _setSortOrder,
      _setSortBy,
      filterByPreference,
      _setFilterBy,
      genrePreference,
      officialRatingPreference,
      yearPreference,
      tagPreference,
      audioLanguagePreference,
      subtitleLanguagePreference,
      detailPreference,
      setSelectedGenres,
      setSelectedOfficialRatings,
      setSelectedYears,
      setSelectedTags,
      setSelectedAudioLanguages,
      setSelectedSubtitleLanguages,
      setSelectedDetails,
      setFilterOwner,
      searchParams.sortBy,
      searchParams.sortOrder,
      searchParams.filterBy,
      searchParams.genre,
      setGenrePreference,
    ]),
  );

  const setSortBy = useCallback(
    (sortBy: SortByOption[]) => {
      const sop = getSortByPreference(libraryId, sortByPreference);
      if (sortBy[0] !== sop) {
        setSortByPreference({ ...sortByPreference, [libraryId]: sortBy[0] });
      }
      _setSortBy(sortBy);
    },
    [libraryId, sortByPreference, setSortByPreference, _setSortBy],
  );

  const setSortOrder = useCallback(
    (sortOrder: SortOrderOption[]) => {
      const sop = getSortOrderPreference(libraryId, sortOrderPreference);
      if (sortOrder[0] !== sop) {
        setOrderByPreference({
          ...sortOrderPreference,
          [libraryId]: sortOrder[0],
        });
      }
      _setSortOrder(sortOrder);
    },
    [libraryId, sortOrderPreference, setOrderByPreference, _setSortOrder],
  );

  const setFilter = useCallback(
    (filterBy: FilterByOption[]) => {
      const fp = getFilterByPreference(libraryId, filterByPreference);
      if (filterBy[0] !== fp) {
        setFilterByPreference({
          ...filterByPreference,
          [libraryId]: filterBy[0],
        });
      }
      _setFilterBy(filterBy);
    },
    [libraryId, filterByPreference, setFilterByPreference, _setFilterBy],
  );

  // Genres / years / tags: save the per-library memory then update the active
  // atom (mirrors setSortBy, and avoids a save-effect that would write the
  // outgoing library's selection onto the incoming one).
  const setGenres = useCallback(
    (genres: string[]) => {
      setGenrePreference({ ...genrePreference, [libraryId]: genres });
      setSelectedGenres(genres);
    },
    [libraryId, genrePreference, setGenrePreference, setSelectedGenres],
  );

  const setYears = useCallback(
    (years: string[]) => {
      setYearPreference({ ...yearPreference, [libraryId]: years });
      setSelectedYears(years);
    },
    [libraryId, yearPreference, setYearPreference, setSelectedYears],
  );

  const setTags = useCallback(
    (tags: string[]) => {
      setTagPreference({ ...tagPreference, [libraryId]: tags });
      setSelectedTags(tags);
    },
    [libraryId, tagPreference, setTagPreference, setSelectedTags],
  );

  // A functional update, unlike the setters above: the language sheet stays
  // open across picks and keeps calling the setter of the render that opened
  // it, so nothing here may be read from that render.
  const setAudioLanguages = useCallback(
    (languages: string[]) => {
      setAudioLanguagePreference((saved) => ({
        ...saved,
        [libraryId]: languages,
      }));
      setSelectedAudioLanguages(languages);
    },
    [libraryId, setAudioLanguagePreference, setSelectedAudioLanguages],
  );

  const setSubtitleLanguages = useCallback(
    (languages: string[]) => {
      setSubtitleLanguagePreference((saved) => ({
        ...saved,
        [libraryId]: languages,
      }));
      setSelectedSubtitleLanguages(languages);
    },
    [libraryId, setSubtitleLanguagePreference, setSelectedSubtitleLanguages],
  );

  // An updater for the same reason: every one of these filters writes its own
  // key into the one selection they share.
  const setDetails = useCallback(
    (update: (previous: DetailFilters) => DetailFilters) => {
      setDetailPreference((saved) => ({
        ...saved,
        [libraryId]: update(getDetailFilterPreference(libraryId, saved)),
      }));
      setSelectedDetails(update);
    },
    [libraryId, setDetailPreference, setSelectedDetails],
  );

  // Functional, like the language setters: the phone chip's sheet stays open
  // across picks and keeps calling the setter of the render that opened it.
  const setOfficialRatings = useCallback(
    (ratings: string[]) => {
      setOfficialRatingPreference((saved) => ({
        ...saved,
        [libraryId]: ratings,
      }));
      setSelectedOfficialRatings(ratings);
    },
    [libraryId, setOfficialRatingPreference, setSelectedOfficialRatings],
  );

  const nrOfCols = posterGridColumns(windowWidth);

  const { data: library, isLoading: isLibraryLoading } = useQuery({
    queryKey: ["library", libraryId],
    queryFn: async () => {
      if (!api) return null;
      const response = await getLibraryApi(api).getItem({
        itemId: libraryId,
        userId: user?.Id,
      });
      return response.data;
    },
    enabled: !!api && !!user?.Id && !!libraryId,
    staleTime: 60 * 1000,
  });

  // A playlist opens in its own order unless the user chose a sort for it. The
  // focus effect may have run before the library loaded and applied the name
  // sort, so the choice is made again here, and only for a playlist with no
  // saved sort: a sort the user picked is saved and stays. The sort atoms are
  // shared, so it is only touched while this screen owns them.
  const isPlaylistPage = library?.Type === "Playlist";
  const defaultSortBy = defaultSortFor(isPlaylistPage);
  useEffect(() => {
    defaultSortRef.current = defaultSortBy;
    if (
      !shouldSelectPlaylistDefault({
        isPlaylist: isPlaylistPage,
        urlSortBy: searchParams.sortBy,
        savedSort: getSortByPreference(libraryId, sortByPreference),
        owner: filterOwner,
        libraryId,
        current: sortBy[0],
      })
    )
      return;
    _setSortBy([SortByOption.Default]);
  }, [
    defaultSortBy,
    isPlaylistPage,
    libraryId,
    sortByPreference,
    searchParams.sortBy,
    filterOwner,
    sortBy,
    _setSortBy,
  ]);

  // Collections and playlists that hold items of this library (Jellyfin 12).
  // The policy is covered by utils/library/libraryTabs.test.ts, the counts by
  // hooks/useLibraryTabs.test.tsx.
  const tabState = useLibraryTabs(library);
  const { tabs, setActiveTab } = tabState;
  const tabsInSwitch = switchedTab !== undefined;
  const activeTab: LibraryTab = tabsInSwitch
    ? tabs.includes(switchedTab)
      ? switchedTab
      : "items"
    : tabState.activeTab;
  const hasTabs = tabs.length > 1;
  const hasFilterBar = libraryTabUsesFilterBar(activeTab);

  // Offered on Jellyfin 12+ and on movie, show or mixed libraries only. That
  // gates the buttons and the Filters2 call, not what is sent below: a
  // selection can only have been made through those buttons, an older server
  // ignores the parameters, and waiting for the version would send a first,
  // unfiltered request on a cold cache.
  const languageFilters = useLanguageFilters(library);
  // Shared with the language filters above: one request for both.
  const serverVersion = useServerVersion();

  // Only a TV library has episodes still to air. `/Shows/Upcoming` answers for
  // any parent, with nothing.
  const showUpcoming = library?.CollectionType === "tvshows";
  const openUpcoming = useCallback(() => {
    router.push({
      pathname: "/(auth)/(tabs)/(libraries)/upcoming",
      params: { parentId: libraryId },
    } as any);
  }, [router, libraryId]);

  const sortOptions = sortOptionsFor(library?.CollectionType);

  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({
      title: library?.Name || "",
    });
  }, [library]);

  // The filter atoms are global, and the collection or playlist opened from a
  // tab rewrites them while this screen stays mounted underneath. So the query
  // runs on the selection this library holds for itself, and a tab that
  // ignores the filter bar leaves even that out: it would refetch what it
  // already has and lose its scroll position.
  const filterKey =
    hasFilterBar && ownFilters
      ? [
          ownFilters.genres,
          ownFilters.officialRatings,
          ownFilters.years,
          ownFilters.tags,
          ownFilters.audioLanguages,
          ownFilters.subtitleLanguages,
          [detailFiltersKey(ownFilters.details)],
          ownFilters.sortBy,
          ownFilters.sortOrder,
          ownFilters.filterBy,
        ]
      : [];

  // Identifies the result set on screen. A change of tab, filters or sort,
  // reset included, has to show its results from the top instead of staying
  // deep in the previous set, so the list is keyed by it and starts over.
  //
  // Scrolling the existing list to the top does not work on iOS: the header is
  // transparent and the system insets the list under it, React Native clamps
  // a scroll to offset 0, which is behind the header, and a list that has just
  // mounted has no inset yet to aim at.
  const filterSignature = [
    activeTab,
    ...filterKey.map((values) => values.join(",")),
  ].join("|");

  // The alphabet picker. A letter is a place in the list the tab and the
  // filters describe, so it is remembered with their signature and only
  // applies while they match it: another tab, or a list under other filters,
  // opens at its top. It belongs to the items tab, next to the sort it
  // depends on. The logic is covered by utils/jellyfin/alphabetJump.test.ts.
  const canJumpToLetter =
    hasFilterBar &&
    sortBy[0] === SortByOption.SortName &&
    supportsNameBounds(serverVersion);
  // `serial` tells one jump from the next, the same letter again included:
  // that is the way back to the first of its titles, so every jump starts the
  // list over the way a filter change does, through its key.
  // On a phone a jump keeps the whole list: it opens at the letter's place,
  // `offset` titles in, and scrolling up loads what comes before. On TV the
  // list is cut to start at the letter, which the focus moves through better.
  const [jump, setJump] = useState<{
    letter: string;
    scope: string;
    serial: number;
    offset: number;
  } | null>(null);
  const currentJump = jump?.scope === filterSignature ? jump : null;
  const jumpLetter = currentJump?.letter ?? null;
  const descending = ownFilters?.sortOrder[0] === SortOrderOption.Descending;
  const jumpParams = useMemo(
    () =>
      Platform.isTV ? alphabetJumpParams(jumpLetter, descending) : undefined,
    [jumpLetter, descending],
  );
  const listStart = Platform.isTV
    ? 0
    : jumpStart(currentJump?.offset ?? 0, nrOfCols);

  // What the filter bar selects. The grid and the Play All / Shuffle queue
  // are both built from it, so they cannot drift apart. Null until the
  // library has a selection of its own: nothing is asked for before that.
  const libraryFilter = useMemo(
    (): LibraryItemsFilter | null =>
      ownFilters && {
        userId: user?.Id,
        libraryId,
        libraryType: library?.Type,
        collectionType: library?.CollectionType,
        isPlaylist: library?.Type === "Playlist",
        sortBy: ownFilters.sortBy[0],
        sortOrder: ownFilters.sortOrder[0],
        filterBy: ownFilters.filterBy as ItemFilter[],
        genres: ownFilters.genres,
        officialRatings: ownFilters.officialRatings,
        years: ownFilters.years,
        tags: ownFilters.tags,
        audioLanguages: ownFilters.audioLanguages,
        subtitleLanguages: ownFilters.subtitleLanguages,
        details: ownFilters.details,
        serverVersion,
      },
    [
      user?.Id,
      libraryId,
      library?.CollectionType,
      library?.Type,
      ownFilters,
      serverVersion,
    ],
  );

  const source = useTitleSource();
  const fetchWindow = useCallback(
    async (
      window: ListWindow,
      bounds?: { nameLessThan?: string; nameStartsWithOrGreater?: string },
    ): Promise<BaseItemDtoQueryResult | null> => {
      if (!source || !library || !libraryFilter) return null;

      // The filter bar's part comes from the filter Play All queues from, so
      // the two cannot drift apart. A collections or playlists tab swaps it,
      // and the item type, for its own.
      const itemsQuery = buildLibraryItemsQuery(libraryFilter);
      return fetchTitles(source, {
        request: {
          userId: itemsQuery.userId,
          parentId: itemsQuery.parentId,
          recursive: itemsQuery.recursive,
          ...getLibraryTabFilters(activeTab, itemsQuery),
          ...getLibraryTabQuery(activeTab, library, Platform.isTV),
          ...(bounds ?? jumpParams),
          limit: window.limit,
          startIndex: window.start,
          enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
          imageTypeLimit: 1,
          fields: ["PrimaryImageAspectRatio", "SortName"],
        },
        // These are part of the filter bar: off the items tab they apply as
        // little as its genres do.
        details: hasFilterBar ? (libraryFilter.details ?? {}) : {},
        options: hasFilterBar
          ? libraryLanguageOptions(libraryFilter)
          : undefined,
      });
    },
    [source, library, libraryFilter, activeTab, hasFilterBar, jumpParams],
  );
  const fetchItems = useCallback(
    ({ pageParam }: { pageParam: ListWindow }) => fetchWindow(pageParam),
    [fetchWindow],
  );

  const jumpTo = useCallback(
    async (letter: string) => {
      let offset = 0;
      const before = Platform.isTV
        ? null
        : alphabetBeforeParams(letter, descending);
      if (before) {
        // How many titles sort ahead of the letter is where it stands.
        const counted = await fetchWindow({ start: 0, limit: 1 }, before);
        offset = counted?.TotalRecordCount ?? 0;
      }
      setJump((previous) => ({
        letter,
        scope: filterSignature,
        serial: (previous?.serial ?? 0) + 1,
        offset,
      }));
    },
    [filterSignature, descending, fetchWindow],
  );

  const itemsQueryKey = [
    "library-items",
    libraryId,
    activeTab,
    ...filterKey,
    jumpParams ?? null,
    listStart,
    // Every jump loads anew from its letter, the same letter again included:
    // pages kept from the last one would put the letter elsewhere.
    Platform.isTV ? 0 : (currentJump?.serial ?? 0),
    // Which sort key goes to the server can depend on its version.
    serverVersion,
  ];
  const pagination = useInfiniteQuery({
    queryKey: itemsQueryKey,
    queryFn: fetchItems,
    // A jump moves within the list already on screen, so that list stays up
    // until the new page lands. Falling back to the loader would unmount the
    // page, and on TV take the focus off the letter that was just pressed.
    placeholderData: jumpLetter ? keepPreviousData : undefined,
    getNextPageParam: (lastPage, _pages, lastPageParam: ListWindow) =>
      nextWindow(
        lastPageParam,
        lastPage?.Items?.length ?? 0,
        lastPage?.TotalRecordCount,
        PAGE_SIZE,
      ),
    getPreviousPageParam: (_firstPage, _pages, firstPageParam: ListWindow) =>
      previousWindow(firstPageParam.start, nrOfCols, PAGE_SIZE),
    initialPageParam: { start: listStart, limit: PAGE_SIZE } as ListWindow,
    enabled: !!api && !!user?.Id && !!library && !!libraryFilter,
  });
  const {
    data,
    fetchNextPage,
    hasNextPage,
    fetchPreviousPage,
    hasPreviousPage,
    isFetchingPreviousPage,
    isLoading,
  } = pagination;

  // A list of this library on its way for the first time. With a letter
  // chosen and a list still on screen that is a jump landing, and the list
  // being left is dimmed until then. A tab loading for the first time is not:
  // it has no list to dim, only its loader. The tab counts share the key
  // prefix and are no list at all.
  const isFirstFetch =
    useIsFetching({
      queryKey: ["library-items", libraryId],
      predicate: (query) =>
        query.state.data === undefined &&
        !isLibraryTabCountQueryKey(query.queryKey),
    }) > 0;
  const isJumpLanding = jumpLetter !== null && isFirstFetch;

  const flatData = useMemo(() => {
    return (
      (data?.pages.flatMap((p) => p?.Items).filter(Boolean) as BaseItemDto[]) ||
      []
    );
  }, [data]);

  // A playlist normally opens the music playlist screen, which plays its
  // entries through the music player. The ones listed under a library hold that
  // library's videos, so they open as a grid, the way TV opens every playlist.
  const openPlaylistAsGrid = useCallback(
    (item: BaseItemDto) => {
      router.push({
        pathname: "/(auth)/(tabs)/(libraries)/[libraryId]",
        params: { libraryId: item.Id! },
      });
    },
    [router],
  );

  // A playlist page can edit its playlist, as the music screen does. The
  // entry id is the row's own, which differs from the item id when the same
  // video is listed twice.
  const removeFromPlaylist = useRemoveFromPlaylist();
  const removePlaylistEntry = useCallback(
    (item: BaseItemDto) => {
      if (!libraryId) return;
      removeFromPlaylist.mutate({
        playlistId: libraryId,
        entryIds: [item.PlaylistItemId ?? item.Id!],
      });
    },
    [libraryId, removeFromPlaylist],
  );

  const grid = useCardGrid({
    items: Platform.isTV ? [] : flatData,
    columns: nrOfCols,
    enableActionSheet: true,
    onRemoveFromPlaylist:
      isPlaylistPage && !Platform.isTV ? removePlaylistEntry : undefined,
    onPressItem: activeTab === "playlists" ? openPlaylistAsGrid : undefined,
  });

  const generalFilters = useFilterOptions();
  const detailKinds = useMemo(() => detailFilterKinds(library), [library]);
  const detailEntries = useDetailFilterEntries({
    kinds: detailKinds,
    studiosOf: library?.Type === "Playlist" ? undefined : library?.Id,
    details: selectedDetails,
    setDetails,
  });
  // The two language filters, described once for the mobile chips and the TV
  // sheet. Empty when the filters are not offered.
  const languageFilterEntries = useMemo(
    (): FilterEntry[] =>
      languageFilters.enabled
        ? [
            {
              key: "audioLanguageFilter",
              title: t("library.filters.audio_languages"),
              options: withSelectedLanguages(
                languageFilters.audio,
                selectedAudioLanguages,
              ),
              selected: selectedAudioLanguages,
              set: setAudioLanguages,
              multiple: true,
            },
            {
              key: "subtitleLanguageFilter",
              title: t("library.filters.subtitle_languages"),
              options: withSelectedLanguages(
                languageFilters.subtitle,
                selectedSubtitleLanguages,
              ),
              selected: selectedSubtitleLanguages,
              set: setSubtitleLanguages,
              multiple: true,
            },
          ]
        : [],
    [
      languageFilters.enabled,
      languageFilters.audio,
      languageFilters.subtitle,
      selectedAudioLanguages,
      setAudioLanguages,
      selectedSubtitleLanguages,
      setSubtitleLanguages,
      t,
    ],
  );
  // Every filter that is one entry on both: chips on the phone, groups on TV.
  const extraEntries = useMemo(
    () => [...detailEntries, ...languageFilterEntries],
    [detailEntries, languageFilterEntries],
  );
  const filterEntries = useMemo(
    () => [
      {
        key: "genre",
        component: (
          <FilterButton
            variant='row'
            id={libraryId}
            queryKey='genreFilter'
            queryFn={async () => {
              if (!api) return null;
              const response = await getFilterApi(api).getQueryFiltersLegacy({
                userId: user?.Id,
                parentId: libraryId,
              });
              return response.data.Genres || [];
            }}
            set={setGenres}
            values={selectedGenres}
            title={t("library.filters.genres")}
            renderItemLabel={(item) => item.toString()}
          />
        ),
      },
      {
        key: "year",
        component: (
          <FilterButton
            variant='row'
            id={libraryId}
            queryKey='yearFilter'
            queryFn={async () => {
              if (!api) return null;
              const response = await getFilterApi(api).getQueryFiltersLegacy({
                userId: user?.Id,
                parentId: libraryId,
              });
              return response.data.Years || [];
            }}
            set={setYears}
            values={selectedYears}
            title={t("library.filters.years")}
            renderItemLabel={(item) => item.toString()}
          />
        ),
      },
      {
        key: "tags",
        component: (
          <FilterButton
            variant='row'
            id={libraryId}
            queryKey='tagsFilter'
            queryFn={async () => {
              if (!api) return null;
              const response = await getFilterApi(api).getQueryFiltersLegacy({
                userId: user?.Id,
                parentId: libraryId,
              });
              return response.data.Tags || [];
            }}
            set={setTags}
            values={selectedTags}
            title={t("library.filters.tags")}
            renderItemLabel={(item) => item.toString()}
          />
        ),
      },
      {
        key: "officialRatings",
        component: (
          <OfficialRatingsFilterButton
            libraryId={libraryId}
            collectionType={library?.CollectionType}
            enabled={!!library}
            set={setOfficialRatings}
            values={selectedOfficialRatings}
            title={t("library.filters.official_ratings")}
            variant='row'
          />
        ),
      },
      ...extraEntries.map((filter) => ({
        key: filter.key,
        component: (
          <FilterButton
            variant='row'
            id={libraryId}
            queryKey={filter.key}
            options={filter.options.map((option) => option.value)}
            set={filter.set}
            values={filter.selected}
            title={filter.title}
            renderItemLabel={(item) =>
              getLanguageFilterLabel(filter.options, item)
            }
            multiple={filter.multiple}
          />
        ),
      })),
      {
        key: "filterOptions",
        component: (
          <FilterButton
            variant='row'
            id={libraryId}
            queryKey='filters'
            queryFn={async () => generalFilters.map((s) => s.key)}
            set={setFilter}
            values={filterBy}
            title={t("library.filters.filter_by")}
            renderItemLabel={(item) =>
              generalFilters.find((i) => i.key === item)?.value || ""
            }
          />
        ),
      },
    ],
    [
      libraryId,
      api,
      user?.Id,
      selectedGenres,
      setGenres,
      selectedYears,
      setYears,
      selectedTags,
      setTags,
      library,
      selectedOfficialRatings,
      setOfficialRatings,
      extraEntries,
      filterBy,
      setFilter,
      generalFilters,
    ],
  );

  // Every value the filters hold, each with a cross to take it out again.
  const { resetAllFilters } = useFilterReset(libraryId, defaultSortBy);
  const activeFilters = useMemo((): ActiveFilter[] => {
    if (!hasFilterBar) return [];
    const each = (
      group: string,
      values: string[],
      set: (values: string[]) => void,
      label: (value: string) => string = (value) => value,
    ): ActiveFilter[] =>
      values.map((value) => ({
        key: `${group}:${value}`,
        label: label(value),
        remove: () => set(values.filter((other) => other !== value)),
      }));
    return [
      ...each("genre", selectedGenres, setGenres),
      ...each("year", selectedYears, setYears),
      ...each("tag", selectedTags, setTags),
      ...each("rating", selectedOfficialRatings, setOfficialRatings),
      ...extraEntries.flatMap((filter) =>
        each(filter.key, filter.selected, filter.set, (value) =>
          getLanguageFilterLabel(filter.options, value),
        ),
      ),
      ...each(
        "filterBy",
        filterBy,
        (values) => setFilter(values as FilterByOption[]),
        (value) =>
          generalFilters.find((option) => option.key === value)?.value ?? value,
      ),
    ];
  }, [
    hasFilterBar,
    selectedGenres,
    setGenres,
    selectedYears,
    setYears,
    selectedTags,
    setTags,
    selectedOfficialRatings,
    setOfficialRatings,
    extraEntries,
    filterBy,
    setFilter,
    generalFilters,
  ]);

  // The picks as a whole, to be kept under a name and set again at once.
  const applyPicks = useCallback(
    ({
      kind: _kind,
      genres = [],
      years = [],
      tags = [],
      officialRatings = [],
      filterBy = [],
      audioLanguages = [],
      subtitleLanguages = [],
      ...details
    }: FilterPicks) => {
      setGenres(genres);
      setYears(years);
      setTags(tags);
      setOfficialRatings(officialRatings);
      setFilter(filterBy as FilterByOption[]);
      setAudioLanguages(audioLanguages);
      setSubtitleLanguages(subtitleLanguages);
      setDetails(() => details);
    },
    [
      setGenres,
      setYears,
      setTags,
      setOfficialRatings,
      setFilter,
      setAudioLanguages,
      setSubtitleLanguages,
      setDetails,
    ],
  );
  const savedFilters = useSavedFilters({
    offered: [
      "genres",
      "years",
      "tags",
      "officialRatings",
      "filterBy",
      ...detailEntries.map(({ key }) => key),
      ...(languageFilters.enabled
        ? ["audioLanguages", "subtitleLanguages"]
        : []),
    ],
    picks: {
      genres: selectedGenres,
      years: selectedYears,
      tags: selectedTags,
      officialRatings: selectedOfficialRatings,
      filterBy,
      audioLanguages: selectedAudioLanguages,
      subtitleLanguages: selectedSubtitleLanguages,
      ...selectedDetails,
    },
    labels: activeFilters.map(({ label }) => label),
    apply: applyPicks,
  });

  const suggestions = useCallback(
    () =>
      source && libraryFilter
        ? fetchSuggestions(source, {
            request: buildLibraryItemsQuery(libraryFilter),
            details: libraryFilter.details ?? {},
            options: libraryLanguageOptions(libraryFilter),
          })
        : Promise.resolve([]),
    [source, libraryFilter],
  );
  const canSuggest = hasFilterBar && !!library;
  const { suggest, isLoading: isSuggesting } = useSuggestion(
    canSuggest ? suggestions : undefined,
  );
  // The row of chips under the switch: the tabs when the switch does not
  // offer them, and the saved filters. The Filter chip itself stands with
  // the count.
  const hasChipBar =
    (hasTabs && !tabsInSwitch) ||
    (hasFilterBar && savedFilters.saved.length > 0);
  // A letter jump narrows the list to a stretch of the alphabet, and its
  // count would read as the library's.
  const count =
    jumpLetter === null || !Platform.isTV
      ? (data?.pages[0]?.TotalRecordCount ?? null)
      : null;

  // Where the row of chips stands: a pick starts the list over, header
  // included, and the chip just used would be out of sight again.
  const filterBarOffset = useRef(0);
  const { showModal, isVisible: modalVisible, modalState } = useGlobalModal();
  const activeFilterCount = activeFilters.length;
  const filterMenu = useMemo(
    () => (
      <FilterMenuSheet
        rows={filterEntries}
        active={activeFilters}
        onResetAll={resetAllFilters}
        saved={savedFilters}
      />
    ),
    [filterEntries, activeFilters, resetAllFilters, savedFilters],
  );
  // The sheet is drawn from what it was handed: while it is up, a value
  // taken out there hands it the filters as they are now.
  const shownFilterMenu = useRef<ReactNode>(null);
  useEffect(() => {
    const menuIsUp =
      modalVisible &&
      !!shownFilterMenu.current &&
      modalState.content === shownFilterMenu.current;
    if (!menuIsUp || modalState.content === filterMenu) return;
    shownFilterMenu.current = filterMenu;
    showModal(filterMenu);
  }, [filterMenu, modalVisible, modalState.content, showModal]);
  const openFilterMenu = useCallback(() => {
    shownFilterMenu.current = filterMenu;
    showModal(filterMenu);
  }, [showModal, filterMenu]);
  const FilterBar = useCallback(
    ({ withFilter }: { withFilter: boolean }) => (
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: filterBarOffset.current, y: 0 }}
        scrollEventThrottle={64}
        onScroll={({ nativeEvent }) => {
          filterBarOffset.current = nativeEvent.contentOffset.x;
        }}
        contentContainerStyle={{
          display: "flex",
          paddingHorizontal: 15,
          paddingTop: FILTER_BAR_PADDING_TOP,
          paddingBottom: FILTER_BAR_PADDING_BOTTOM,
          flexDirection: "row",
        }}
        data={[
          // Collections and playlists, where the library has them.
          ...(tabsInSwitch ? [] : tabs)
            .filter(
              (tab): tab is Exclude<LibraryTab, "items"> => tab !== "items",
            )
            .map((tab) => ({
              key: `tab-${tab}`,
              component: (
                <LibraryTabChip
                  tab={tab}
                  selected={activeTab === tab}
                  onSelect={setActiveTab}
                />
              ),
            })),
          // A collections or playlists tab lists containers, which the
          // filters do not apply to.
          ...(hasFilterBar
            ? [
                ...(withFilter
                  ? [
                      {
                        key: "filters",
                        component: (
                          <FilterMenuChip
                            count={activeFilterCount}
                            onPress={openFilterMenu}
                          />
                        ),
                      },
                    ]
                  : []),
                ...savedFilters.saved.map((filter) => ({
                  key: `saved-${filter.id}`,
                  component: (
                    <SavedFilterChip filter={filter} saved={savedFilters} />
                  ),
                })),
              ]
            : []),
        ]}
        renderItem={({ item }) => item.component}
        keyExtractor={(item) => item.key}
      />
    ),
    [
      tabs,
      tabsInSwitch,
      activeTab,
      setActiveTab,
      hasFilterBar,
      savedFilters,
      activeFilterCount,
      openFilterMenu,
    ],
  );

  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  // iOS draws the header over the list, which leaves it that much room.
  const topSpace = Platform.OS === "ios" ? headerHeight : 0;
  // The tabs and the filter bar, which the letter rail has to start below.
  const [listHeaderHeight, setListHeaderHeight] = useState(0);

  // Scrolled past the bar of chips, a little scroll back up brings it in
  // over the list; scrolling on down takes it away again.
  const [floatingBarShown, setFloatingBarShown] = useState(false);
  // Scrolled down the list, the header offers the way back to its top.
  const [scrolledDown, setScrolledDown] = useState(false);
  const listRef = useRef<FlashListRef<CardData>>(null);
  // Marks the rail's letter for the scroll offset; set further down, where
  // the titles are.
  const markTopLetter = useRef<(y: number) => void>(() => {});
  const lastScrollY = useRef(0);
  const floatingBar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(floatingBar, {
      toValue: floatingBarShown ? 1 : 0,
      duration: FLOATING_BAR_ANIMATION_MS,
      useNativeDriver: true,
    }).start();
  }, [floatingBarShown, floatingBar]);
  const onListScroll = useCallback(
    (y: number) => {
      const scrolled = y;
      const delta = y - lastScrollY.current;
      lastScrollY.current = y;
      markTopLetter.current(y);
      setScrolledDown(scrolled > Math.max(listHeaderHeight, 1) + 200);
      // Unmeasured, the header counts as in sight: the list settling under
      // the header as it mounts reads as a scroll back up.
      if (listHeaderHeight === 0 || scrolled < listHeaderHeight)
        setFloatingBarShown(false);
      else if (delta < -FLOATING_BAR_SCROLL_DELTA) setFloatingBarShown(true);
      else if (delta > FLOATING_BAR_SCROLL_DELTA) setFloatingBarShown(false);
    },
    [headerHeight, listHeaderHeight],
  );

  // Shuffle, and Play All where the order is the user's own: a playlist.
  // Covered by hooks/useLibraryPlayQueue.test.tsx.
  const { playAll, shuffle, isStarting } = useLibraryPlayQueue(libraryFilter);
  // The queue is the items tab's list: a collections or playlists tab lists
  // containers, which no player opens one after another.
  const canQueue =
    hasFilterBar && !!library && isQueueableLibrary(library.CollectionType);
  const isEmpty = flatData.length === 0;
  // Back to the top of the whole list. A list opened at a letter has not
  // loaded what comes before it, so it starts over from the top instead.
  const scrollToTop = useCallback(() => {
    if ((data?.pageParams[0] as ListWindow | undefined)?.start) {
      setJump(null);
      return;
    }
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [data?.pageParams]);

  const [_playlistOptionsOpen, setPlaylistOptionsOpen] = useState(false);
  // The header has one right-hand slot, so everything that goes there is set
  // in one place. A show library gets Upcoming and is never queueable, so the
  // two do not compete. TV has no header: its buttons sit by the filter bar.
  useEffect(() => {
    if (Platform.isTV) return;
    // A playlist keeps its play buttons and gains a menu for the playlist
    // itself, which the music screen offers the same way.
    const playlistMenu = (
      <HeaderButton
        onPress={() => setPlaylistOptionsOpen(true)}
        accessibilityRole='button'
        accessibilityLabel={t("music.playlists.playlist_options")}
      >
        <HeaderIcon name='more' />
      </HeaderButton>
    );
    const toTopButton = scrolledDown ? (
      <HeaderButton
        onPress={scrollToTop}
        accessibilityRole='button'
        accessibilityLabel={t("library.scroll_to_top")}
      >
        <HeaderIcon name='toTop' />
      </HeaderButton>
    ) : null;
    const suggestButton = suggest ? (
      <HeaderButton
        onPress={suggest}
        disabled={isSuggesting || isEmpty}
        accessibilityRole='button'
        accessibilityLabel={t("library.suggest.button")}
      >
        <HeaderIcon
          name='suggest'
          tintColor={isSuggesting || isEmpty ? "#737373" : "white"}
        />
      </HeaderButton>
    ) : null;
    navigation.setOptions({
      headerRight: isPlaylistPage
        ? () =>
            canQueue ? (
              <LibraryPlayButtons
                onPlayAll={playAll}
                onShuffle={shuffle}
                disabled={isEmpty || isStarting}
              >
                {playlistMenu}
              </LibraryPlayButtons>
            ) : (
              <HeaderButtonGroup>{playlistMenu}</HeaderButtonGroup>
            )
        : showUpcoming
          ? () => (
              <HeaderButtonGroup>
                {toTopButton}
                {suggestButton}
                <HeaderButton variant='text' onPress={openUpcoming}>
                  <Text>{t("upcoming.title")}</Text>
                </HeaderButton>
              </HeaderButtonGroup>
            )
          : canQueue
            ? () => (
                <LibraryPlayButtons
                  onShuffle={shuffle}
                  disabled={isEmpty || isStarting}
                  leading={toTopButton}
                >
                  {suggestButton}
                </LibraryPlayButtons>
              )
            : suggestButton || toTopButton
              ? () => (
                  <HeaderButtonGroup>
                    {toTopButton}
                    {suggestButton}
                  </HeaderButtonGroup>
                )
              : undefined,
    });
  }, [
    navigation,
    isPlaylistPage,
    showUpcoming,
    openUpcoming,
    t,
    canQueue,
    playAll,
    shuffle,
    isEmpty,
    isStarting,
    suggest,
    isSuggesting,
    scrolledDown,
    scrollToTop,
  ]);

  // Where the jump's letter stands in the titles loaded, once its own list is
  // in: the list still on screen while it loads starts somewhere else.
  const firstWindow = data?.pageParams[0] as ListWindow | undefined;
  const jumpIndex =
    currentJump && !pagination.isPlaceholderData && firstWindow
      ? currentJump.offset - firstWindow.start
      : -1;
  const jumpScrollIndex =
    jumpIndex > 0 && jumpIndex < flatData.length ? jumpIndex : undefined;

  // The rail marks the letter of the titles at the top of the screen, as the
  // list is scrolled as much as after a jump.
  const [visibleLetter, setVisibleLetter] = useState<string | null>(null);
  // Read through a ref: a list may not take a new viewability callback.
  const flatDataRef = useRef(flatData);
  flatDataRef.current = flatData;
  // The first row mostly out from under iOS's header, whose titles the list
  // shows at that offset. Rows are laid out after the list's own header.
  markTopLetter.current = (y: number) => {
    const list = listRef.current;
    if (!list) return;
    const { startIndex, endIndex } = list.computeVisibleIndices();
    for (let index = Math.max(0, startIndex); index <= endIndex; index++) {
      const layout = list.getLayout(index);
      // A row counts once most of it is out from under the header.
      if (!layout || layout.y + layout.height / 2 + listHeaderHeight <= y)
        continue;
      const item = flatDataRef.current[index];
      if (!item) return;
      const letter = letterOfTitle(item.Name, item.SortName);
      setVisibleLetter((previous) => (previous === letter ? previous : letter));
      return;
    }
  };
  const onViewableItemsChanged = useCallback(
    () => markTopLetter.current(lastScrollY.current),
    [],
  );

  const posterOpacity = isJumpLanding ? OUTGOING_LIST_OPACITY : 1;
  if (Platform.isTV) {
    return (
      <TVLibraryContent
        libraryId={libraryId}
        library={library}
        fromSeeAll={fromSeeAll}
        ready={!isLibraryLoading && !!ownFilters}
        tabState={tabState}
        flatData={flatData}
        count={count}
        saved={savedFilters}
        fetchSuggestions={canSuggest ? suggestions : undefined}
        pagination={pagination}
        resultKey={JSON.stringify([...itemsQueryKey, jump?.serial ?? 0])}
        filters={{
          genres: [selectedGenres, setGenres],
          years: [selectedYears, setYears],
          tags: [selectedTags, setTags],
          officialRatings: [selectedOfficialRatings, setOfficialRatings],
          extra: extraEntries,
          sortBy: [sortBy, setSortBy],
          sortOrder: [sortOrder, setSortOrder],
          filterBy: [filterBy, setFilter],
          options: generalFilters,
        }}
        queue={
          canQueue
            ? { shuffle, playAll: isPlaylistPage ? playAll : undefined }
            : undefined
        }
        openUpcoming={showUpcoming ? openUpcoming : undefined}
        jumpLetter={jumpLetter}
        jumpTo={canJumpToLetter ? jumpTo : undefined}
        posterOpacity={posterOpacity}
        embedded={embedded}
      />
    );
  }

  // Keep tabs mounted while their new list loads. Without its own filters
  // the query has not started, which is not an empty library.
  if (isLibraryLoading || !ownFilters || (isLoading && !hasTabs))
    return (
      <View className='w-full h-full'>
        {/* The bar above stays put while the list loads. */}
        {listHeader && (
          <View
            style={{ paddingTop: Platform.OS === "ios" ? headerHeight : 0 }}
          >
            {listHeader}
          </View>
        )}
        <View className='flex-1 items-center justify-center'>
          <Loader />
        </View>
      </View>
    );

  return (
    <>
      <FlashList
        // Mounted anew once a jump's list has landed, so that it opens at
        // the letter rather than where the list being left stood.
        key={`${orientation}|${filterSignature}|${jump?.serial ?? 0}|${pagination.isPlaceholderData}`}
        style={{ opacity: posterOpacity }}
        ListEmptyComponent={
          <View className='flex flex-col items-center justify-center h-full'>
            {isLoading ? (
              <Loader />
            ) : (
              <Text className='font-bold text-xl text-neutral-500'>
                {t("library.no_results")}
              </Text>
            )}
          </View>
        }
        // The room under iOS's transparent header is the list's own, not an
        // inset: React Native clamps a scroll to offset 0, so with an inset
        // the way back to the top stopped short of the header's height.
        contentInsetAdjustmentBehavior='never'
        data={grid.data}
        renderItem={grid.renderItem}
        extraData={[orientation, nrOfCols]}
        keyExtractor={grid.keyExtractor}
        numColumns={nrOfCols}
        onEndReached={() => {
          if (hasNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={1}
        // A jump opens the list at its letter: the titles ahead of it come
        // in as the list is scrolled back up, and stay where they belong.
        initialScrollIndex={jumpScrollIndex}
        // A jump's letter lands below the header and the chips that come
        // back over the list, not under them.
        initialScrollIndexParams={{ viewOffset: topSpace + JUMP_LANDING_GAP }}
        onStartReached={() => {
          if (hasPreviousPage && !isFetchingPreviousPage) {
            fetchPreviousPage();
          }
        }}
        onStartReachedThreshold={1}
        onViewableItemsChanged={
          canJumpToLetter ? onViewableItemsChanged : undefined
        }
        ref={listRef}
        onScroll={(event) => onListScroll(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={32}
        ListHeaderComponent={
          <View
            style={{ paddingTop: topSpace }}
            onLayout={(event) =>
              setListHeaderHeight(event.nativeEvent.layout.height - topSpace)
            }
          >
            {listHeader}
            {hasChipBar ? (
              <FilterBar withFilter={false} />
            ) : (
              <View style={{ height: listHeader ? 4 : LIST_HEADER_GAP }} />
            )}
            <LibraryResultsBar
              count={count}
              filter={
                hasFilterBar ? (
                  <FilterMenuChip
                    count={activeFilterCount}
                    onPress={openFilterMenu}
                  />
                ) : undefined
              }
              sort={
                hasFilterBar
                  ? {
                      options: sortOptions,
                      sortBy,
                      setSortBy,
                      sortOrder,
                      setSortOrder,
                    }
                  : undefined
              }
            />
          </View>
        }
        contentContainerStyle={{
          paddingBottom:
            24 + (Platform.OS === "ios" ? TAB_HEIGHT + insets.bottom : 0),
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        ItemSeparatorComponent={() => <View style={{ height: grid.rowGap }} />}
      />
      {(hasFilterBar || (hasTabs && !tabsInSwitch)) && (
        <Animated.View
          pointerEvents={floatingBarShown ? "box-none" : "none"}
          className='absolute left-0 right-0'
          style={{
            // No background of its own: the chips float over the list right
            // under the header, whose scrim fades out, so a bar drew a seam.
            top: Platform.OS === "ios" ? headerHeight : 0,
            paddingLeft: insets.left,
            paddingRight: insets.right,
            opacity: floatingBar,
            transform: [
              {
                translateY: floatingBar.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-12, 0],
                }),
              },
            ],
          }}
        >
          <FilterBar withFilter />
        </Animated.View>
      )}
      {canJumpToLetter && (
        <AlphabetRail
          active={Platform.isTV ? jumpLetter : (visibleLetter ?? jumpLetter)}
          onSelect={jumpTo}
          // Only iOS draws its bars over the list, a transparent header and
          // a floating tab bar. On Android the screen ends where they begin,
          // and clearing them again there left the rail centred too high.
          style={{
            top: Platform.OS === "ios" ? headerHeight : 0,
            bottom: Platform.OS === "ios" ? TAB_HEIGHT + insets.bottom : 0,
            right: insets.right,
          }}
          clearTop={listHeaderHeight}
        />
      )}
      {grid.actionSheet}
    </>
  );
};

/**
 * The one chip for every filter, with how many values they hold; it opens
 * them all in one sheet.
 */
const FilterMenuChip = ({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      accessibilityRole='button'
      accessibilityLabel={t("library.filters.title")}
      accessibilityValue={{ text: String(count) }}
      onPress={onPress}
      className={`mr-1 px-3 py-1.5 rounded-full flex-row items-center border ${
        count > 0
          ? "bg-accent-600 border-accent-700"
          : "bg-neutral-900 border-neutral-900"
      }`}
    >
      <Ionicons name='options-outline' size={14} color='white' />
      <Text className='ml-1.5 text-xs font-semibold'>
        {t("library.filters.title")}
      </Text>
      {count > 0 && (
        <View className='ml-1.5 bg-white rounded-full px-1.5'>
          <Text className='text-[10px] font-bold text-accent-700'>{count}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

/** What the route shows for a link that does not name a library. */
const LibraryNotFound = () => {
  const { t } = useTranslation();
  return (
    <View className='w-full h-full flex items-center justify-center px-8'>
      {Platform.isTV ? (
        <TVLibraryNotFound />
      ) : (
        <Text className='font-bold text-xl text-neutral-500 text-center'>
          {t("not_found.title")}
        </Text>
      )}
    </View>
  );
};

/**
 * The route answers any one-word link, so its id is checked before anything is
 * asked of the server: the music notification's link on Android reached it as
 * the library "notification.click" (Sentry REACT-NATIVE-EM and EN). Covered by
 * components/library/libraryPage.test.tsx.
 */
const Page = () => {
  const params = useLocalSearchParams() as unknown as Partial<
    Record<keyof LibraryPageParams, string | string[]>
  >;
  const { libraryId } = params;
  const isLibraryId = isJellyfinId(libraryId);
  // The link is the user's or another app's, so the log gets its shape only.
  const refusedShape = isLibraryId ? null : describeValueShape(libraryId);

  useEffect(() => {
    if (!refusedShape) return;
    writeToLog(
      "WARN",
      `Did not open a library: its libraryId (${refusedShape}) is not a Jellyfin id`,
    );
  }, [refusedShape]);

  if (!isLibraryId) return <LibraryNotFound />;
  // A link with a sort or a filter ("See all" on Home) opens the full list;
  // the Libraries list opens the library's own page, its rows first.
  const opensList =
    Platform.isTV ||
    !!(
      params.sortBy ||
      params.sortOrder ||
      params.filterBy ||
      params.fromSeeAll ||
      params.genre
    );
  if (opensList) return <LibraryPage />;
  return (
    <LibraryHome
      libraryId={libraryId as string}
      renderList={({ key, ...props }) => <LibraryPage key={key} {...props} />}
    />
  );
};

export default React.memo(Page);
