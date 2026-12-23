import {
  type BaseItemDto,
  type BaseItemKind,
  ItemFields,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { useAtom } from "jotai";
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  RefreshControl,
  ScrollView,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from "react-native";
import { CardRow } from "@/components/cards/CardRow";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import {
  getItemNavigation,
  TouchableItemRouter,
} from "@/components/common/TouchableItemRouter";
import {
  useAppSidebarHidden,
  useSidebarToggleSpot,
} from "@/components/navigation/SidebarToggle";
import { LoadingSkeleton } from "@/components/search/LoadingSkeleton";
import { RecentSearches } from "@/components/search/RecentSearches";
import {
  SearchBarWide,
  searchBarWideHeight,
} from "@/components/search/SearchBarWide";
import { SearchItemWrapper } from "@/components/search/SearchItemWrapper";
import { SearchResultFilters } from "@/components/search/SearchResultFilters";
import { SearchShelves } from "@/components/search/SearchShelves";
import { SearchSortMenu } from "@/components/search/SearchSortMenu";
import { SearchTabButtons } from "@/components/search/SearchTabButtons";
import { SearchTopHit } from "@/components/search/SearchTopHit";
import {
  type SearchType,
  showSearchSort,
} from "@/components/search/searchFilters";
import {
  LIBRARY_SORTS,
  type LibrarySort,
  type SortOrder,
  sortLibraryResults,
  sortSeerrResults,
} from "@/components/search/searchSort";
import { TVSearchPage } from "@/components/search/TVSearchPage";
import {
  SeerrIndexPage,
  SeerrSearchSort,
} from "@/components/seerr/SeerrIndexPage";
import { SEARCH_RESULT_LIMIT } from "@/constants/Search";
import { SEARCH_TAB_ROW_HEIGHT } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import { takeSearchFocusRequest } from "@/hooks/useDesktopShortcuts";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSeerr } from "@/hooks/useSeerr";
import { useServerVersion } from "@/hooks/useServerVersion";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { useTVOptionModal } from "@/hooks/useTVOptionModal";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useSettings } from "@/utils/atoms/settings";
import { currentTab } from "@/utils/currentTab";
import { isAbortLikeError } from "@/utils/errors";
import { eventBus } from "@/utils/eventBus";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { searchPeople, searchStudios } from "@/utils/jellyfin/search";
import { isLargeApple } from "@/utils/largeApple";
import { logAndCaptureError } from "@/utils/log";
import { activeSearchEngine } from "@/utils/searchEngine";
import {
  availableFilters,
  type SearchResultFilter,
  type SearchResultGroups,
  showsSection,
  topHit,
} from "@/utils/searchResults";
import { isSeerrQuery } from "@/utils/seerr/queries";
import { searchSeerr } from "@/utils/seerr/search";
import { loadDiscoverSliders } from "@/utils/seerr/sliders";
import type { MovieResult, PersonResult, TvResult } from "@/utils/seerr/types";
import { MediaType } from "@/utils/seerr/types";
import { createStreamystatsApi } from "@/utils/streamystats";

/**
 * Where the page has its own search field (SearchBarWide) rather than the
 * system's in the header: iPad and Mac, and the browser, whose header field
 * hides behind a button and cannot be focused from a key.
 */
const pageSearchField = isLargeApple || Platform.OS === "web";
/**
 * The field's top under the status bar on iPad and Mac, where it stands in
 * the navigation bar's place: centred on the sidebar's floating ☰ (48 high,
 * 3 above the inset), the field being 44 high.
 */
const SEARCH_BAR_IN_HEADER_TOP = -1;
/** Room for that ☰ before the field: its 48, its 16 inset and a gap. */
const SEARCH_BAR_TOGGLE_ROOM = 16 + 48 + 12;

// The people and studio requests are covered by utils/jellyfin/search.test.ts,
// the TV's studio section by components/search/TVSearchPage.test.tsx.
/** Side of an artist's round photo in the search results, in points. */
const SEARCH_ARTIST_ARTWORK_SIZE = 80;

/** Side of an album, song or playlist cover in the search results, in points. */
const SEARCH_ARTWORK_SIZE = 112;

export default function SearchPage() {
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showItemActions } = useTVItemActionModal();
  const { showOptions } = useTVOptionModal();

  const { width: windowWidth } = useWindowDimensions();
  // Read from the context so a page with no header gets 0, as on the home.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // iPad and Mac have no navigation bar here: their field stands in its
  // place, level with the sidebar's ☰ (SEARCH_BAR_IN_HEADER_TOP).
  const sidebarHidden = useAppSidebarHidden() && isLargeApple;
  const barTop = isLargeApple
    ? insets.top + SEARCH_BAR_IN_HEADER_TOP
    : headerHeight;
  // What the page's own bar takes on iPad and Mac, under the navigation bar,
  // whose room the system adds to the scroll view by itself (the native tabs
  // set that whatever the page asks for).
  const barSpace = pageSearchField ? searchBarWideHeight(windowWidth) : 0;

  // How far Discover's hero reaches up, to the screen's edge: past the bars, the
  // buttons over it on a phone, and the 8 points above the block and the hero
  // each. Android's header is opaque, and its hero starts below the buttons. So
  // is the web's, but the search field stands over the page there: up to the
  // header, or the picture had a hard edge under the field.
  const heroBleedTop =
    Platform.OS === "ios"
      ? barTop + (pageSearchField ? barSpace : SEARCH_TAB_ROW_HEIGHT) + 16
      : Platform.OS === "web" && pageSearchField
        ? barSpace + 16
        : 0;

  const [user] = useAtom(userAtom);

  const { t } = useTranslation();

  const { q } = params as { q: string };

  const [searchType, setSearchType] = useState<SearchType>("Library");

  // Pulling down asks again for what the screen shows: Discover's rows and
  // the results of either search.
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === "search" || isSeerrQuery(query.queryKey),
      });
    } finally {
      setRefreshing(false);
    }
  }, [queryClient]);
  const [search, setSearch] = useState<string>("");

  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timeout);
  }, [search]);

  const [api] = useAtom(apiAtom);
  const serverVersion = useServerVersion();

  const { settings } = useSettings();
  const { seerrApi } = useSeerr();
  const [seerrOrderBy, setSeerrOrderBy] = useState<SeerrSearchSort>(
    SeerrSearchSort[SeerrSearchSort.DEFAULT] as unknown as SeerrSearchSort,
  );
  const [seerrSortOrder, setSeerrSortOrder] = useState<SortOrder>("desc");
  // Relevance is the order the search engine answered with. Ascending, as
  // the library pages start.
  const [librarySort, setLibrarySort] = useState<LibrarySort>("Relevance");
  const [librarySortOrder, setLibrarySortOrder] = useState<SortOrder>("asc");

  const searchEngine = useMemo(() => activeSearchEngine(settings), [settings]);

  useEffect(() => {
    if (q && q.length > 0) {
      setSearch(q);
    }
  }, [q]);

  const searchFn = useCallback(
    async ({
      types,
      query,
      signal,
    }: {
      types: BaseItemKind[];
      query: string;
      signal?: AbortSignal;
    }): Promise<BaseItemDto[]> => {
      if (!api || !query) {
        return [];
      }

      try {
        if (searchEngine === "Jellyfin") {
          const searchApi = await getLibraryApi(api).getItems(
            {
              searchTerm: query,
              limit: SEARCH_RESULT_LIMIT,
              includeItemTypes: types,
              recursive: true,
              userId: user?.Id,
              // For the sort by date added.
              fields: [ItemFields.DateCreated],
            },
            { signal },
          );

          return (searchApi.data.Items as BaseItemDto[]) || [];
        }

        if (searchEngine === "Streamystats") {
          if (!settings?.streamyStatsServerUrl || !api.accessToken) {
            return [];
          }

          const streamyStatsApi = createStreamystatsApi({
            serverUrl: settings.streamyStatsServerUrl,
            jellyfinToken: api.accessToken,
          });

          const typeMap: Record<BaseItemKind, string> = {
            Movie: "movies",
            Series: "series",
            Episode: "episodes",
            Person: "actors",
            BoxSet: "movies",
            Audio: "audio",
          } as Record<BaseItemKind, string>;

          const searchType = types.length === 1 ? typeMap[types[0]] : "media";
          const response = await streamyStatsApi.searchIds(
            query,
            searchType as "movies" | "series" | "episodes" | "actors" | "media",
            SEARCH_RESULT_LIMIT,
            signal,
          );

          // searchIds answers with every list, empty when the server's body has
          // none: covered by utils/streamystats/api.test.ts.
          const allIds: string[] = [
            ...response.data.movies,
            ...response.data.series,
            ...response.data.episodes,
            ...response.data.actors,
            ...response.data.audio,
          ];

          if (!allIds.length) {
            return [];
          }

          const itemsResponse = await getLibraryApi(api).getItems(
            {
              ids: allIds,
              enableImageTypes: ["Primary", "Backdrop", "Thumb"],
              fields: [ItemFields.DateCreated],
            },
            { signal },
          );

          return (itemsResponse.data.Items as BaseItemDto[]) || [];
        }

        return [];
      } catch (error) {
        // Aborted requests are routine; anything else used to render as
        // "no results" with no trace of the failure.
        if (!isAbortLikeError(error)) {
          logAndCaptureError("Search request failed", error);
        }
        return [];
      }
    },
    [api, searchEngine, settings, user?.Id],
  );

  // Separate search function for music types - always uses Jellyfin since Streamystats doesn't support music
  const jellyfinSearchFn = useCallback(
    async ({
      types,
      query,
      signal,
    }: {
      types: BaseItemKind[];
      query: string;
      signal?: AbortSignal;
    }): Promise<BaseItemDto[]> => {
      if (!api || !query) {
        return [];
      }

      try {
        const searchApi = await getLibraryApi(api).getItems(
          {
            searchTerm: query,
            limit: SEARCH_RESULT_LIMIT,
            includeItemTypes: types,
            recursive: true,
            userId: user?.Id,
            fields: [ItemFields.DateCreated],
          },
          { signal },
        );

        return (searchApi.data.Items as BaseItemDto[]) || [];
      } catch (error) {
        if (!isAbortLikeError(error)) {
          logAndCaptureError("Music search request failed", error);
        }
        return [];
      }
    },
    [api, user?.Id],
  );

  type HeaderSearchBarRef = {
    focus: () => void;
    blur: () => void;
    setText: (text: string) => void;
    clearText: () => void;
    cancelSearch: () => void;
  };

  const searchBarRef = useRef<HeaderSearchBarRef>(null);
  const searchFieldRef = useRef<TextInputInstance>(null);
  const navigation = useNavigation();
  // The tab's root has no back button: the corner is the sidebar button's.
  useSidebarToggleSpot();
  useLayoutEffect(() => {
    // iPad, Mac and web have the page's own field (SearchBarWide).
    if (pageSearchField) return;
    navigation.setOptions({
      headerSearchBarOptions: {
        ref: searchBarRef,
        placeholder: t("search.search"),
        onChangeText: (e: any) => {
          router.setParams({ q: "" });
          setSearch(e.nativeEvent.text);
        },
        hideWhenScrolling: false,
        autoFocus: false,
        // Android: color of the user-typed text (was dark and unreadable on the dark header)
        textColor: "#fff",
        // Android: placeholder and icon color
        hintTextColor: "#fff",
        headerIconColor: "#fff",
      },
    });
  }, [navigation]);

  useEffect(() => {
    const focusField = () => {
      searchBarRef.current?.focus();
      searchFieldRef.current?.focus();
    };
    const unsubscribe = eventBus.on("searchTabPressed", () => {
      // Only a press on the tab already open asks for the field: on the way in
      // the keyboard would cover half of what the page has to show.
      if (!navigation.isFocused()) return;
      takeSearchFocusRequest();
      focusField();
    });
    // The `/` key on the desktop asks for the field from another page: it
    // exists once this one is shown.
    const unsubscribeFocus = navigation.addListener("focus", () => {
      if (takeSearchFocusRequest()) requestAnimationFrame(focusField);
    });

    return () => {
      unsubscribe();
      unsubscribeFocus();
    };
  }, [navigation]);

  const { data: moviesFound, isFetching: l1 } = useQuery({
    queryKey: ["search", "movies", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["Movie"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  const { data: seriesFound, isFetching: l2 } = useQuery({
    queryKey: ["search", "series", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["Series"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  const { data: episodesFound, isFetching: l3 } = useQuery({
    queryKey: ["search", "episodes", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["Episode"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  const { data: collectionsFound, isFetching: l7 } = useQuery({
    queryKey: ["search", "collections", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["BoxSet"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  // Jellyfin's own search asks the Persons API, which can leave the musicians
  // out. Streamystats ranks people itself, so it keeps its own.
  const { data: actorsFound, isFetching: l8 } = useQuery({
    // The version picks between the two ways of leaving the musicians out,
    // which do not answer alike, so an answer is only good for the version
    // it was asked under.
    queryKey: [
      "search",
      "actors",
      searchEngine,
      debouncedSearch,
      serverVersion,
    ],
    queryFn: ({ signal }) =>
      searchEngine === "Jellyfin"
        ? searchPeople({
            api,
            userId: user?.Id,
            query: debouncedSearch,
            serverVersion,
            signal,
          })
        : searchFn({
            query: debouncedSearch,
            types: ["Person"],
            signal,
          }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  // Always Jellyfin: Streamystats does not index studios.
  const { data: studiosFound, isFetching: l13 } = useQuery({
    queryKey: ["search", "studios", debouncedSearch],
    queryFn: ({ signal }) =>
      searchStudios({
        api,
        userId: user?.Id,
        query: debouncedSearch,
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  // Music search queries - always use Jellyfin since Streamystats doesn't support music
  const { data: artistsFound, isFetching: l9 } = useQuery({
    queryKey: ["search", "artists", debouncedSearch],
    queryFn: ({ signal }) =>
      jellyfinSearchFn({
        query: debouncedSearch,
        types: ["MusicArtist"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  const { data: albumsFound, isFetching: l10 } = useQuery({
    queryKey: ["search", "albums", debouncedSearch],
    queryFn: ({ signal }) =>
      jellyfinSearchFn({
        query: debouncedSearch,
        types: ["MusicAlbum"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  const { data: songsFound, isFetching: l11 } = useQuery({
    queryKey: ["search", "songs", debouncedSearch],
    queryFn: ({ signal }) =>
      jellyfinSearchFn({
        query: debouncedSearch,
        types: ["Audio"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  const { data: playlistsFound, isFetching: l12 } = useQuery({
    queryKey: ["search", "playlists", debouncedSearch],
    queryFn: ({ signal }) =>
      jellyfinSearchFn({
        query: debouncedSearch,
        types: ["Playlist"],
        signal,
      }),
    enabled: searchType === "Library" && debouncedSearch.length > 0,
  });

  // The Library results in the order picked, for the phone and the TV alike.
  const {
    movies,
    series,
    episodes,
    collections,
    actors,
    studios,
    artists,
    albums,
    songs,
    playlists,
  } = useMemo(() => {
    const sorted = (items?: BaseItemDto[]) =>
      sortLibraryResults(items, librarySort, librarySortOrder);
    return {
      movies: sorted(moviesFound),
      series: sorted(seriesFound),
      episodes: sorted(episodesFound),
      collections: sorted(collectionsFound),
      actors: sorted(actorsFound),
      studios: sorted(studiosFound),
      artists: sorted(artistsFound),
      albums: sorted(albumsFound),
      songs: sorted(songsFound),
      playlists: sorted(playlistsFound),
    };
  }, [
    moviesFound,
    seriesFound,
    episodesFound,
    collectionsFound,
    actorsFound,
    studiosFound,
    artistsFound,
    albumsFound,
    songsFound,
    playlistsFound,
    librarySort,
    librarySortOrder,
  ]);

  const noResults = useMemo(() => {
    return !(
      movies?.length ||
      episodes?.length ||
      series?.length ||
      collections?.length ||
      actors?.length ||
      studios?.length ||
      artists?.length ||
      albums?.length ||
      songs?.length ||
      playlists?.length
    );
  }, [
    episodes,
    movies,
    series,
    collections,
    actors,
    studios,
    artists,
    albums,
    songs,
    playlists,
  ]);

  const loading = useMemo(() => {
    return l1 || l2 || l3 || l7 || l8 || l9 || l10 || l11 || l12 || l13;
  }, [l1, l2, l3, l7, l8, l9, l10, l11, l12, l13]);

  // The phone's results: the best match large on top, and chips that narrow
  // the rows to one kind. A new search starts on all of them again.
  const resultGroups = useMemo(
    () => ({
      movies,
      series,
      episodes,
      collections,
      actors,
      studios,
      artists,
      albums,
      songs,
      playlists,
    }),
    [
      movies,
      series,
      episodes,
      collections,
      actors,
      studios,
      artists,
      albums,
      songs,
      playlists,
    ],
  );
  const [resultFilter, setResultFilter] = useState<SearchResultFilter>("all");
  useEffect(() => setResultFilter("all"), [debouncedSearch]);
  const filters = useMemo(() => availableFilters(resultGroups), [resultGroups]);
  const shownFilter = filters.includes(resultFilter) ? resultFilter : "all";
  const shows = (section: keyof SearchResultGroups) =>
    showsSection(shownFilter, section);
  const bestMatch = useMemo(
    () => topHit(debouncedSearch, resultGroups),
    [debouncedSearch, resultGroups],
  );

  // A search that stood a moment and found something is kept as a recent one.
  const { recent, clear: clearRecent } = useRecentSearches({
    query: debouncedSearch,
    found: !loading && !noResults,
  });
  const searchFor = useCallback((query: string) => {
    setSearch(query);
    searchBarRef.current?.setText(query);
  }, []);

  // TV item press handler
  const handleItemPress = useCallback(
    (item: BaseItemDto) => {
      const navigation = getItemNavigation(item, currentTab());
      router.push(navigation as any);
    },
    [router],
  );

  // A search the library has nothing for goes to Seerr on its own, so a
  // missing title can be requested from the results.
  const seerrFallback =
    !!seerrApi &&
    searchType === "Library" &&
    debouncedSearch.length > 0 &&
    !loading &&
    noResults;
  // Shares SeerrIndexPage's query, which draws the phone's results: here only
  // to know whether there are any to head.
  const { data: seerrFallbackResults } = useQuery({
    queryKey: ["search", "seerr", "results", debouncedSearch],
    queryFn: () => searchSeerr(seerrApi, debouncedSearch),
    enabled: !Platform.isTV && seerrFallback,
  });

  // Seerr search for TV
  const { data: seerrTVResults, isFetching: seerrTVLoading } = useQuery({
    queryKey: ["search", "seerr", "tv", debouncedSearch],
    queryFn: async () => {
      return await searchSeerr(seerrApi, debouncedSearch);
    },
    enabled:
      Platform.isTV &&
      !!seerrApi &&
      (searchType === "Discover" || seerrFallback) &&
      debouncedSearch.length > 0,
  });

  // Seerr's results for TV, sorted as the phone sorts them.
  const seerrMovieResults = useMemo(
    () =>
      sortSeerrResults(
        seerrTVResults?.filter(
          (r) => r.mediaType === MediaType.MOVIE,
        ) as MovieResult[],
        seerrOrderBy,
        seerrSortOrder,
        (m) => m?.title,
        debouncedSearch,
      ),
    [seerrTVResults, seerrOrderBy, seerrSortOrder, debouncedSearch],
  );

  const seerrTvResults = useMemo(
    () =>
      sortSeerrResults(
        seerrTVResults?.filter(
          (r) => r.mediaType === MediaType.TV,
        ) as TvResult[],
        seerrOrderBy,
        seerrSortOrder,
        (t) => t?.name,
        debouncedSearch,
      ),
    [seerrTVResults, seerrOrderBy, seerrSortOrder, debouncedSearch],
  );

  const seerrPersonResults = useMemo(
    () =>
      sortSeerrResults(
        seerrTVResults?.filter(
          (r) => r.mediaType === "person",
        ) as PersonResult[],
        seerrOrderBy,
        seerrSortOrder,
        (p) => p?.name,
        debouncedSearch,
      ),
    [seerrTVResults, seerrOrderBy, seerrSortOrder, debouncedSearch],
  );

  const seerrTVNoResults = useMemo(() => {
    return (
      !seerrMovieResults?.length &&
      !seerrTvResults?.length &&
      !seerrPersonResults?.length
    );
  }, [seerrMovieResults, seerrTvResults, seerrPersonResults]);

  // Fetch discover settings for TV (when no search query in Discover mode)
  const { data: discoverSliders } = useQuery({
    queryKey: ["search", "seerr", "discoverSettings", "tv"],
    queryFn: () => loadDiscoverSliders(seerrApi),
    enabled:
      Platform.isTV &&
      !!seerrApi &&
      searchType === "Discover" &&
      debouncedSearch.length === 0,
  });

  // TV Seerr press handlers
  const handleSeerrMoviePress = useCallback(
    (item: MovieResult) => {
      router.push({
        pathname: "/(auth)/(tabs)/(search)/seerr/page",
        params: {
          mediaTitle: item.title,
          releaseYear: String(new Date(item.releaseDate || "").getFullYear()),
          canRequest: "true",
          posterSrc:
            seerrApi?.imageProxy(item.posterPath, "w600_and_h900_bestv2") || "",
          mediaType: MediaType.MOVIE,
          id: String(item.id),
          backdropPath: item.backdropPath || "",
          overview: item.overview || "",
        },
      });
    },
    [router, seerrApi],
  );

  const handleSeerrTvPress = useCallback(
    (item: TvResult) => {
      router.push({
        pathname: "/(auth)/(tabs)/(search)/seerr/page",
        params: {
          mediaTitle: item.name,
          releaseYear: String(new Date(item.firstAirDate || "").getFullYear()),
          canRequest: "true",
          posterSrc:
            seerrApi?.imageProxy(item.posterPath, "w600_and_h900_bestv2") || "",
          mediaType: MediaType.TV,
          id: String(item.id),
          backdropPath: item.backdropPath || "",
          overview: item.overview || "",
        },
      });
    },
    [router, seerrApi],
  );

  const handleSeerrPersonPress = useCallback(
    (item: PersonResult) => {
      router.push(`/(auth)/seerr/person/${item.id}` as any);
    },
    [router],
  );

  // The sort of the tab on screen: Seerr's for Discover, the Library's
  // otherwise. Relevance has no order to pick.
  const seerrSorts = useMemo(
    () =>
      Object.keys(SeerrSearchSort)
        .filter((v) => Number.isNaN(Number(v)))
        .map((value) => ({
          value,
          label: t(`home.settings.plugins.seerr.order_by.${value}`),
        })),
    [t],
  );
  const librarySorts = useMemo(
    () =>
      LIBRARY_SORTS.map((value) => ({
        value: value as string,
        label: t(`search.library_sort.${value}`),
      })),
    [t],
  );
  const sortMenu =
    searchType === "Discover"
      ? {
          sorts: seerrSorts,
          sort: seerrOrderBy as unknown as string,
          onSort: (value: string) =>
            setSeerrOrderBy(value as unknown as SeerrSearchSort),
          order: seerrSortOrder as SortOrder | undefined,
          onOrder: setSeerrSortOrder,
        }
      : {
          sorts: librarySorts,
          sort: librarySort as string,
          onSort: (value: string) => setLibrarySort(value as LibrarySort),
          order: librarySort === "Relevance" ? undefined : librarySortOrder,
          onOrder: setLibrarySortOrder,
        };

  // On TV, as on the TV library page: a sheet for the sort, one for the order.
  const tvSortButtons = showSearchSort(debouncedSearch)
    ? {
        sortValue:
          sortMenu.sorts.find((s) => s.value === sortMenu.sort)?.label ?? "",
        onSortPress: () =>
          showOptions({
            title: t("library.filters.sort_by"),
            options: sortMenu.sorts.map((s) => ({
              label: s.label,
              value: s.value,
              selected: s.value === sortMenu.sort,
            })),
            onSelect: sortMenu.onSort,
          }),
        orderValue: sortMenu.order
          ? t(`library.filters.${sortMenu.order}`)
          : undefined,
        onOrderPress: () =>
          showOptions({
            title: t("library.filters.sort_order"),
            options: (["asc", "desc"] as const).map((order) => ({
              label: t(`library.filters.${order}`),
              value: order,
              selected: order === sortMenu.order,
            })),
            onSelect: sortMenu.onOrder,
          }),
      }
    : undefined;

  // Render TV search page
  if (Platform.isTV) {
    return (
      <TVSearchPage
        search={search}
        setSearch={setSearch}
        debouncedSearch={debouncedSearch}
        movies={movies}
        series={series}
        episodes={episodes}
        collections={collections}
        actors={actors}
        studios={studios}
        artists={artists}
        albums={albums}
        songs={songs}
        playlists={playlists}
        loading={loading}
        noResults={noResults}
        onItemPress={handleItemPress}
        onItemLongPress={showItemActions}
        searchType={searchType}
        setSearchType={setSearchType}
        showDiscover={!!seerrApi}
        seerrFallback={seerrFallback}
        sortButtons={tvSortButtons}
        seerrMovies={seerrMovieResults}
        seerrTv={seerrTvResults}
        seerrPersons={seerrPersonResults}
        seerrLoading={seerrTVLoading}
        seerrNoResults={seerrTVNoResults}
        onSeerrMoviePress={handleSeerrMoviePress}
        onSeerrTvPress={handleSeerrTvPress}
        onSeerrPersonPress={handleSeerrPersonPress}
        discoverSliders={discoverSliders}
        recentSearches={recent}
        onClearRecentSearches={clearRecent}
        topHit={bestMatch}
      />
    );
  }

  // The tabs come with Seerr; the sort with any search, so the Library
  // results sort without Seerr too.
  const tabButtons = seerrApi ? (
    <SearchTabButtons
      searchType={searchType}
      setSearchType={(type) => {
        // With nothing typed the page is there to browse, not the keyboard.
        if (!search) searchFieldRef.current?.blur();
        setSearchType(type);
      }}
      t={t}
      fit={pageSearchField}
    />
  ) : null;
  // Covered by components/search/searchFilters.test.ts.
  const sortButton = showSearchSort(debouncedSearch) ? (
    <SearchSortMenu
      sorts={sortMenu.sorts}
      sort={sortMenu.sort}
      onSort={sortMenu.onSort}
      order={sortMenu.order}
      onOrder={sortMenu.onOrder}
      t={t}
    />
  ) : null;

  const page = (
    <ScrollView
      keyboardDismissMode='on-drag'
      keyboardShouldPersistTaps='handled'
      contentInsetAdjustmentBehavior='automatic'
      scrollIndicatorInsets={{ top: barSpace }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          progressViewOffset={barSpace}
        />
      }
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingTop: barSpace,
        paddingBottom: 60,
      }}
    >
      <View
        className='flex flex-col'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        {!pageSearchField && (tabButtons || sortButton) && (
          // Over Discover's hero, whose picture reaches up behind it.
          <View className='pl-4 pr-4 flex flex-row' style={{ zIndex: 1 }}>
            {tabButtons}
            {sortButton}
          </View>
        )}

        <View className='mt-2'>
          <LoadingSkeleton isLoading={loading} />
        </View>

        {searchType === "Library" ? (
          <View className={l1 || l2 ? "opacity-0" : "opacity-100"}>
            {debouncedSearch.length > 0 && !loading && (
              <SearchResultFilters
                filters={filters}
                value={shownFilter}
                onChange={setResultFilter}
              />
            )}
            {shownFilter === "all" && bestMatch && !loading && (
              <SearchTopHit item={bestMatch} />
            )}
            <CardRow
              enableActionSheet
              title={t("search.movies")}
              items={shows("movies") ? (movies ?? []) : []}
              kind='portrait'
              hideIfEmpty
            />
            <CardRow
              enableActionSheet
              title={t("search.series")}
              items={shows("series") ? (series ?? []) : []}
              kind='portrait'
              hideIfEmpty
            />
            <CardRow
              enableActionSheet
              title={t("search.episodes")}
              items={shows("episodes") ? (episodes ?? []) : []}
              kind='wide'
              hideIfEmpty
            />
            <CardRow
              enableActionSheet
              title={t("search.collections")}
              items={shows("collections") ? (collections ?? []) : []}
              kind='portrait'
              hideIfEmpty
            />
            <CardRow
              enableActionSheet
              title={t("search.actors")}
              items={shows("actors") ? (actors ?? []) : []}
              kind='portrait'
              hideIfEmpty
            />
            <CardRow
              title={t("search.studios")}
              items={shows("studios") ? (studios ?? []) : []}
              kind='wide'
              hideIfEmpty
            />
            {/* Music search results */}
            <SearchItemWrapper
              items={shows("artists") ? artists : []}
              header={t("search.artists")}
              renderItem={(item: BaseItemDto) => {
                const imageUrl = getItemImageUrl(api, item, "primary", {
                  width: SEARCH_ARTIST_ARTWORK_SIZE,
                });
                return (
                  <TouchableItemRouter
                    item={item}
                    key={item.Id}
                    className='flex flex-col w-24 mr-2 items-center'
                  >
                    <View
                      style={{
                        width: SEARCH_ARTIST_ARTWORK_SIZE,
                        height: SEARCH_ARTIST_ARTWORK_SIZE,
                        borderRadius: SEARCH_ARTIST_ARTWORK_SIZE / 2,
                        overflow: "hidden",
                        backgroundColor: "#1a1a1a",
                      }}
                    >
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit='cover'
                        />
                      ) : (
                        <View className='flex-1 items-center justify-center bg-neutral-800'>
                          <Text className='text-xl'>👤</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={2} className='mt-2 text-center'>
                      {item.Name}
                    </Text>
                  </TouchableItemRouter>
                );
              }}
            />
            <SearchItemWrapper
              items={shows("albums") ? albums : []}
              header={t("search.albums")}
              renderItem={(item: BaseItemDto) => {
                const imageUrl = getItemImageUrl(api, item, "primary", {
                  width: SEARCH_ARTWORK_SIZE,
                });
                return (
                  <TouchableItemRouter
                    item={item}
                    key={item.Id}
                    className='flex flex-col w-28 mr-2'
                  >
                    <View
                      style={{
                        width: SEARCH_ARTWORK_SIZE,
                        height: SEARCH_ARTWORK_SIZE,
                        borderRadius: 8,
                        overflow: "hidden",
                        backgroundColor: "#1a1a1a",
                      }}
                    >
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit='cover'
                        />
                      ) : (
                        <View className='flex-1 items-center justify-center bg-neutral-800'>
                          <Text className='text-4xl'>🎵</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={2} className='mt-2'>
                      {item.Name}
                    </Text>
                    <Text className='opacity-50 text-xs' numberOfLines={1}>
                      {item.AlbumArtist || item.Artists?.join(", ")}
                    </Text>
                  </TouchableItemRouter>
                );
              }}
            />
            <SearchItemWrapper
              items={shows("songs") ? songs : []}
              header={t("search.songs")}
              renderItem={(item: BaseItemDto) => {
                const imageUrl = getItemImageUrl(api, item, "primary", {
                  width: SEARCH_ARTWORK_SIZE,
                });
                return (
                  <TouchableItemRouter
                    item={item}
                    key={item.Id}
                    className='flex flex-col w-28 mr-2'
                  >
                    <View
                      style={{
                        width: SEARCH_ARTWORK_SIZE,
                        height: SEARCH_ARTWORK_SIZE,
                        borderRadius: 8,
                        overflow: "hidden",
                        backgroundColor: "#1a1a1a",
                      }}
                    >
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit='cover'
                        />
                      ) : (
                        <View className='flex-1 items-center justify-center bg-neutral-800'>
                          <Text className='text-4xl'>🎵</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={2} className='mt-2'>
                      {item.Name}
                    </Text>
                    <Text className='opacity-50 text-xs' numberOfLines={1}>
                      {item.Artists?.join(", ") || item.AlbumArtist}
                    </Text>
                  </TouchableItemRouter>
                );
              }}
            />
            <SearchItemWrapper
              items={shows("playlists") ? playlists : []}
              header={t("search.playlists")}
              renderItem={(item: BaseItemDto) => {
                const imageUrl = getItemImageUrl(api, item, "primary", {
                  width: SEARCH_ARTWORK_SIZE,
                });
                return (
                  <TouchableItemRouter
                    item={item}
                    key={item.Id}
                    className='flex flex-col w-28 mr-2'
                  >
                    <View
                      style={{
                        width: SEARCH_ARTWORK_SIZE,
                        height: SEARCH_ARTWORK_SIZE,
                        borderRadius: 8,
                        overflow: "hidden",
                        backgroundColor: "#1a1a1a",
                      }}
                    >
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit='cover'
                        />
                      ) : (
                        <View className='flex-1 items-center justify-center bg-neutral-800'>
                          <Text className='text-4xl'>🎶</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={2} className='mt-2'>
                      {item.Name}
                    </Text>
                    <Text className='opacity-50 text-xs'>
                      {item.ChildCount} tracks
                    </Text>
                  </TouchableItemRouter>
                );
              }}
            />
          </View>
        ) : (
          <SeerrIndexPage
            searchQuery={debouncedSearch}
            sortType={seerrOrderBy}
            order={seerrSortOrder}
            heroBleedTop={heroBleedTop}
          />
        )}

        {searchType === "Library" &&
          (seerrFallback ? (
            // Nothing in the library: what Seerr knows by that name, to
            // request, without a switch to the Discover tab first.
            <View>
              {!!seerrFallbackResults?.length && (
                <Text className='text-center text-base font-semibold mt-4 mb-2 px-4 text-neutral-300'>
                  {t("search.not_in_library_seerr")}
                </Text>
              )}
              <SeerrIndexPage
                searchQuery={debouncedSearch}
                sortType={seerrOrderBy}
                order={seerrSortOrder}
              />
            </View>
          ) : !loading && noResults && debouncedSearch.length > 0 ? (
            <View>
              <Text className='text-center text-lg font-bold mt-4'>
                {t("search.no_results_found_for")}
              </Text>
              <Text className='text-xs text-accent-600 text-center'>
                "{debouncedSearch}"
              </Text>
            </View>
          ) : debouncedSearch.length === 0 ? (
            // Nothing typed: the user's own last searches, then titles from
            // their library to start from.
            <View className='mt-2 flex flex-col'>
              <RecentSearches
                searches={recent}
                onPick={searchFor}
                onClear={clearRecent}
              />
              <SearchShelves />
            </View>
          ) : null)}
      </View>
    </ScrollView>
  );

  if (!pageSearchField) return page;
  return (
    <View style={{ flex: 1 }}>
      {page}
      <SearchBarWide
        ref={searchFieldRef}
        // Under a see-through header on iOS; the web's header takes its own room.
        top={Platform.OS === "ios" ? barTop : 0}
        // The sidebar's floating ☰ takes the leading corner while it is
        // put away.
        leadingRoom={sidebarHidden ? SEARCH_BAR_TOGGLE_ROOM : 0}
        value={search}
        onChangeText={(text) => {
          router.setParams({ q: "" });
          setSearch(text);
        }}
      >
        {tabButtons}
        {sortButton}
      </SearchBarWide>
    </View>
  );
}
