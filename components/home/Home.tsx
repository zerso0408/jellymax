import { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  BaseItemKind,
  ItemSortBy,
  SortOrder,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  getLibraryApi,
  getShowApi,
  getSuggestionApi,
  getUserViewApi,
} from "@jellyfin/sdk/lib/utils/api";
import {
  type QueryFunction,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { useAtomValue, useSetAtom } from "jotai";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  View,
} from "react-native";
import { Button } from "@/components/Button";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Text } from "@/components/common/Text";
import { HomeHeroCarousel } from "@/components/home/HomeHeroCarousel";
import { InfiniteScrollingCollectionList } from "@/components/home/InfiniteScrollingCollectionList";
import { StreamystatsPromotedWatchlists } from "@/components/home/StreamystatsPromotedWatchlists";
import { StreamystatsRecommendations } from "@/components/home/StreamystatsRecommendations";
import { useHomeStartupMark } from "@/components/home/useHomeStartupMark";
import { Loader } from "@/components/Loader";
import { MediaListSection } from "@/components/medialists/MediaListSection";
import {
  SidebarShowHeaderButton,
  useAppSidebarHidden,
  useSidebarSwipeSpot,
} from "@/components/navigation/SidebarToggle";
import { NotificationCenterButton } from "@/components/notifications/NotificationCenterButton";
import { Colors } from "@/constants/Colors";
import {
  HOME_ROW_SPACING,
  HOME_SECTION_PAGE_SIZE,
} from "@/constants/HomeLayout";
import { UPCOMING_HOME_PAGE_SIZE } from "@/constants/Upcoming";
import useRouter from "@/hooks/useAppRouter";
import { useHomeScreenSections } from "@/hooks/useHomeScreenSections";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useNotificationHistory } from "@/hooks/useNotificationHistory";
import { useRefreshLibraryOnFocus } from "@/hooks/useRefreshLibraryOnFocus";
import { useRemapHiddenLibraries } from "@/hooks/useRemapHiddenLibraries";
import { useInvalidatePlaybackProgressCache } from "@/hooks/useRevalidatePlaybackProgressCache";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useStartProfile } from "@/hooks/useStartProfile";
import { fetchUpcomingEpisodes } from "@/hooks/useUpcomingEpisodes";
import { useDownload } from "@/providers/DownloadProvider";
import { useIntroSheet } from "@/providers/IntroSheetProvider";
import {
  apiAtom,
  pendingAccountSaveAtom,
  userAtom,
} from "@/providers/JellyfinProvider";
import { homeSectionPageAtom } from "@/utils/atoms/homeSection";
import { useSettings } from "@/utils/atoms/settings";
import { currentTab } from "@/utils/currentTab";
import { fetchCustomHomeSection } from "@/utils/customHomeSection";
import { downloadsSupported } from "@/utils/downloadsSupported";
import { eventBus } from "@/utils/eventBus";
import {
  customSectionPriorities,
  isEventHomeSection,
} from "@/utils/homeScreenSections";
import { recentlyAddedSeeAllParams } from "@/utils/library/seeAll";
import { storage } from "@/utils/mmkv";
import {
  isFromEarlierLaunch,
  markStartup,
  readStartupMarks,
  startupRowName,
} from "@/utils/startupMarks";

// Conditionally load TV version
const HomeTV = Platform.isTV ? require("./Home.tv").Home : null;

type InfiniteScrollingCollectionListSection = {
  type: "InfiniteScrollingCollectionList";
  title?: string;
  queryKey: (string | undefined | null)[];
  queryFn: QueryFunction<BaseItemDto[], any, number>;
  orientation?: "horizontal" | "vertical";
  pageSize?: number;
  priority?: 1 | 2; // 1 = high priority (loads first), 2 = low priority
  parentId?: string; // Library ID for "See All" navigation
  collectionType?: BaseItemDto["CollectionType"]; // Decides the "See All" sort
  showParentTitle?: boolean;
  /** A seasonal row: out of sight until it has items. */
  hideWhileLoading?: boolean;
  /**
   * Loads the row's whole list for its own page, where the row shows only
   * a few (Recently added: the library, newest first).
   */
  browse?: {
    queryFn: QueryFunction<BaseItemDto[], any, number>;
    pageSize: number;
  };
};

type MediaListSectionType = {
  type: "MediaListSection";
  queryKey: (string | undefined)[];
  queryFn: QueryFunction<BaseItemDto>;
  priority?: 1 | 2;
};

type Section = InfiniteScrollingCollectionListSection | MediaListSectionType;

/** What a Recently added row's own page lists of its library. */
const LATEST_ITEM_TYPE: Record<string, BaseItemKind> = {
  movies: "Movie",
  tvshows: "Series",
  music: "MusicAlbum",
  books: "Book",
  musicvideos: "MusicVideo",
};

const sectionKey = (queryKey: (string | undefined | null)[]) =>
  queryKey.join("-");

const HomeMobile = () => {
  const router = useRouter();
  const setSectionPage = useSetAtom(homeSectionPageAtom);
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const insets = useSafeAreaInsets();
  // The hero reaches up under the transparent iOS header to the screen's
  // edge; read from the context so a page with no header gets 0.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const heroBleedTop = Platform.OS === "ios" ? headerHeight : 0;
  const [loading, setLoading] = useState(false);
  const { settings, refreshStreamyfinPluginSettings } = useSettings();
  const homeScreenSections = useHomeScreenSections();
  // The rows Home Screen Sections keeps for this user win over the ones the
  // Streamyfin plugin sets, which its override only copies from it, a few
  // minutes late and without the user's language. Without that plugin, the
  // Streamyfin plugin's rows or the app's own home.
  const homeSections =
    homeScreenSections.sections === null
      ? settings?.home?.sections
      : homeScreenSections.sections;
  const navigation = useNavigation();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { downloadedItems, cleanCacheDirectory } = useDownload();
  const prevIsConnected = useRef<boolean | null>(false);
  const {
    isConnected,
    serverConnected,
    loading: retryLoading,
    retryCheck,
  } = useNetworkStatus();
  const invalidateCache = useInvalidatePlaybackProgressCache();
  const [loadedSections, setLoadedSections] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();
  // Filled in as the launch goes; the Home ready log line carries it.
  const startupDetails = useRef<Record<string, unknown>>({});
  // How long each high-priority row took after Home mounted: only its first
  // load, a pull-to-refresh or a refetch later is not part of the launch.
  const recordStartupRowLoad = useCallback(
    (queryKey: (string | undefined | null)[]) => {
      type RowLoad = { row: string } & Record<string, unknown>;
      const details = startupDetails.current;
      if (!Array.isArray(details.highPriorityRowLoads)) {
        details.highPriorityRowLoads = [];
      }
      const loads = details.highPriorityRowLoads as RowLoad[];
      const row = startupRowName(queryKey);
      if (loads.some((load) => load.row === row)) return;
      const state = queryClient.getQueryState(queryKey);
      const data = state?.data as { pages?: unknown[][] } | undefined;
      loads.push({
        row,
        afterMountMs: Math.round(
          performance.now() - (readStartupMarks().homeMounted ?? 0),
        ),
        status: state?.status,
        items: data?.pages?.reduce((n, page) => n + page.length, 0),
      });
    },
    [queryClient],
  );

  // In render, not an effect: the rows' effects run before Home's own, and a
  // cached row reported loaded before Home had a time to measure it from.
  // Only the first call counts, so a second render changes nothing.
  markStartup("homeMounted");
  const { showIntro } = useIntroSheet();
  // The picker over the home as the app launches, by the start profile choice.
  useStartProfile();
  // Gate the intro so it can't steal presentation from the post-login
  // save-account sheet (both are BottomSheetModals): wait until no save is pending.
  const pendingAccountSave = useAtomValue(pendingAccountSaveAtom);

  // Fallback refresh for newly added content when returning to the home screen
  // (primary path is the LibraryChanged WebSocket event).
  useRefreshLibraryOnFocus();

  // Show intro modal on first launch
  useEffect(() => {
    const hasShownIntro = storage.getBoolean("hasShownIntro");
    // Defer while the save-account sheet is up; this effect re-runs and schedules
    // the intro once the sheet is dismissed (pendingAccountSaveAtom cleared).
    if (!hasShownIntro && !pendingAccountSave) {
      const timer = setTimeout(() => {
        showIntro();
      }, 1000);

      return () => {
        clearTimeout(timer);
      };
    }
  }, [showIntro, pendingAccountSave]);

  useEffect(() => {
    if (isConnected && !prevIsConnected.current) {
      invalidateCache();
    }
    prevIsConnected.current = isConnected;
  }, [isConnected, invalidateCache]);

  // A group of one would pad the lone downloads button, so the bell is left out, not empty.
  const { available: hasNotificationCenter } = useNotificationHistory();
  // The iPad's sidebar put away: its menu button leads Home's group.
  const sidebarHidden = useAppSidebarHidden();
  useSidebarSwipeSpot();

  const hasDownloads = useMemo(() => {
    if (Platform.isTV) return false;
    return downloadedItems.length > 0;
  }, [downloadedItems]);

  useEffect(() => {
    if (Platform.isTV) {
      navigation.setOptions({
        headerLeft: () => null,
      });
      return;
    }
    // No downloads here: the bell alone, or nothing.
    if (!downloadsSupported) {
      navigation.setOptions({
        headerLeft: () =>
          hasNotificationCenter ? <NotificationCenterButton /> : null,
      });
      return;
    }
    navigation.setOptions({
      headerLeft: () => (
        <HeaderButtonGroup>
          {sidebarHidden && <SidebarShowHeaderButton />}
          <HeaderButton
            // On Android the gap before the title follows the last button.
            placement={hasNotificationCenter ? "right" : "left"}
            onPress={() => {
              router.push("/(auth)/downloads");
            }}
          >
            <HeaderIcon
              name='downloads'
              tintColor={hasDownloads ? Colors.primary : "white"}
            />
          </HeaderButton>
          {hasNotificationCenter && <NotificationCenterButton />}
        </HeaderButtonGroup>
      ),
    });
  }, [navigation, router, hasDownloads, hasNotificationCenter, sidebarHidden]);

  useEffect(() => {
    cleanCacheDirectory().catch((_e) =>
      console.error("Something went wrong cleaning cache directory"),
    );
  }, []);

  useEffect(() => {
    const unsubscribe = eventBus.on("scrollToTop", () => {
      // On iOS the native tab scrolls to the top itself. That is a negative
      // offset, below the header, and scrollTo would clamp it to 0.
      if (Platform.OS === "ios") return;
      if (currentTab() === "(home)")
        scrollRef.current?.scrollTo({ y: 0, animated: true });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const {
    data,
    isError: e1,
    isLoading: l1,
    dataUpdatedAt: librariesUpdatedAt,
  } = useQuery({
    queryKey: ["home", "userViews", user?.Id],
    queryFn: async () => {
      if (!api || !user?.Id) {
        return null;
      }

      const response = await getUserViewApi(api).getUserViews({
        userId: user.Id,
      });

      return response.data.Items || null;
    },
    enabled: !!api && !!user?.Id,
    staleTime: 60 * 1000,
  });
  useRemapHiddenLibraries(data, user?.Id);

  useEffect(() => {
    if (l1 || data === undefined) return;
    markStartup("librariesLoaded");
    startupDetails.current.librariesFromCache ??=
      isFromEarlierLaunch(librariesUpdatedAt);
  }, [l1, data, librariesUpdatedAt]);

  const latestMediaLibraries = useMemo(() => {
    const excludedIds = new Set([
      ...(settings.hiddenLibraries ?? []),
      ...(user?.Configuration?.LatestItemsExcludes ?? []),
    ]);
    const excludedTypes = new Set([
      "playlists",
      "livetv",
      "boxsets",
      "channels",
      "folders",
    ]);

    return (data ?? []).filter(
      (library) =>
        library.Id &&
        !excludedIds.has(library.Id) &&
        (!library.CollectionType || !excludedTypes.has(library.CollectionType)),
    );
  }, [
    data,
    settings.hiddenLibraries,
    user?.Configuration?.LatestItemsExcludes,
  ]);

  const refetch = async () => {
    setLoading(true);
    setLoadedSections(new Set());
    await Promise.all([
      refreshStreamyfinPluginSettings(),
      homeScreenSections.refetch(),
    ]);
    await invalidateCache();
    setLoading(false);
  };

  const defaultSections = useMemo(() => {
    if (!api || !user?.Id) return [];

    const latestMediaViews =
      latestMediaLibraries.map<InfiniteScrollingCollectionListSection>(
        (library) => {
          const title = t("home.recently_added_in", {
            libraryName: library.Name,
          });
          const limit = library.CollectionType === "music" ? 30 : 16;
          return {
            title: title || "",
            queryKey: [
              "home",
              "latestMedia",
              api.basePath,
              user.Id,
              library.Id,
            ],
            queryFn: async ({ pageParam = 0 }) => {
              if (pageParam > 0) return [];

              return (
                await getLibraryApi(api).getLatestMedia({
                  userId: user.Id,
                  parentId: library.Id,
                  limit,
                  fields: ["PrimaryImageAspectRatio", "Path"],
                  imageTypeLimit: 1,
                  enableImageTypes: ["Primary", "Backdrop", "Thumb"],
                })
              ).data;
            },
            type: "InfiniteScrollingCollectionList",
            pageSize: limit + 1,
            parentId: library.Id,
            collectionType: library.CollectionType,
            showParentTitle: true,
            browse: {
              pageSize: HOME_SECTION_PAGE_SIZE,
              queryFn: async ({ pageParam = 0 }) => {
                const { sortBy, sortOrder } = recentlyAddedSeeAllParams(
                  library.CollectionType,
                );
                const itemType = LATEST_ITEM_TYPE[library.CollectionType ?? ""];
                return (
                  (
                    await getLibraryApi(api).getItems({
                      userId: user.Id,
                      parentId: library.Id,
                      recursive: true,
                      includeItemTypes: itemType ? [itemType] : undefined,
                      sortBy: [sortBy as ItemSortBy],
                      sortOrder: [sortOrder as unknown as SortOrder],
                      startIndex: pageParam,
                      limit: HOME_SECTION_PAGE_SIZE,
                      fields: ["PrimaryImageAspectRatio", "DateCreated"],
                      imageTypeLimit: 1,
                      enableImageTypes: ["Primary", "Backdrop", "Thumb"],
                    })
                  ).data.Items ?? []
                );
              },
            },
          };
        },
      );

    // Helper to sort items by most recent activity
    const sortByRecentActivity = (items: BaseItemDto[]): BaseItemDto[] => {
      return items.sort((a, b) => {
        const dateA = a.UserData?.LastPlayedDate || a.DateCreated || "";
        const dateB = b.UserData?.LastPlayedDate || b.DateCreated || "";
        return new Date(dateB).getTime() - new Date(dateA).getTime();
      });
    };

    // Helper to deduplicate items by ID
    const deduplicateById = (items: BaseItemDto[]): BaseItemDto[] => {
      const seen = new Set<string>();
      return items.filter((item) => {
        if (!item.Id || seen.has(item.Id)) return false;
        seen.add(item.Id);
        return true;
      });
    };

    // Build the first sections based on merge setting
    const firstSections: Section[] = settings.mergeNextUpAndContinueWatching
      ? [
          {
            title: t("home.continue_and_next_up"),
            queryKey: ["home", "continueAndNextUp"],
            queryFn: async ({ pageParam = 0 }) => {
              // Fetch both in parallel
              const [resumeResponse, nextUpResponse] = await Promise.all([
                getLibraryApi(api).getResumeItems({
                  userId: user.Id,
                  enableImageTypes: ["Primary", "Backdrop", "Thumb"],
                  includeItemTypes: ["Movie", "Episode"],
                  startIndex: 0,
                  limit: 20,
                }),
                getShowApi(api).getNextUp({
                  userId: user?.Id,
                  startIndex: 0,
                  limit: 20,
                  enableImageTypes: ["Primary", "Backdrop", "Thumb"],
                  enableResumable: false,
                }),
              ]);

              const resumeItems = resumeResponse.data.Items || [];
              const nextUpItems = nextUpResponse.data.Items || [];

              // Combine, sort by recent activity, deduplicate
              const combined = [...resumeItems, ...nextUpItems];
              const sorted = sortByRecentActivity(combined);
              const deduplicated = deduplicateById(sorted);

              // Paginate client-side
              return deduplicated.slice(pageParam, pageParam + 10);
            },
            type: "InfiniteScrollingCollectionList",
            orientation: "horizontal",
            pageSize: 10,
            priority: 1,
          },
        ]
      : [
          {
            title: t("home.continue_watching"),
            queryKey: ["home", "resumeItems"],
            queryFn: async ({ pageParam = 0 }) =>
              (
                await getLibraryApi(api).getResumeItems({
                  userId: user.Id,
                  enableImageTypes: ["Primary", "Backdrop", "Thumb"],
                  includeItemTypes: ["Movie", "Episode"],
                  startIndex: pageParam,
                  limit: 10,
                })
              ).data.Items || [],
            type: "InfiniteScrollingCollectionList",
            orientation: "horizontal",
            pageSize: 10,
            priority: 1,
          },
          {
            title: t("home.next_up"),
            queryKey: ["home", "nextUp-all"],
            queryFn: async ({ pageParam = 0 }) =>
              (
                await getShowApi(api).getNextUp({
                  userId: user?.Id,
                  startIndex: pageParam,
                  limit: 10,
                  enableImageTypes: ["Primary", "Backdrop", "Thumb"],
                  enableResumable: false,
                })
              ).data.Items || [],
            type: "InfiniteScrollingCollectionList",
            orientation: "horizontal",
            pageSize: 10,
            priority: 1,
          },
        ];

    // After Continue watching and Next up, where the TV home has it too.
    const upcomingSections: Section[] = settings.showUpcomingOnHome
      ? [
          {
            title: t("upcoming.title"),
            queryKey: ["home", "upcoming", user.Id],
            queryFn: ({ pageParam = 0 }) =>
              fetchUpcomingEpisodes(api, {
                userId: user.Id!,
                startIndex: pageParam,
                limit: UPCOMING_HOME_PAGE_SIZE,
              }),
            type: "InfiniteScrollingCollectionList",
            orientation: "horizontal",
            pageSize: UPCOMING_HOME_PAGE_SIZE,
            priority: 2 as const,
            showParentTitle: true,
          },
        ]
      : [];

    const ss: Section[] = [
      ...firstSections,
      ...upcomingSections,
      ...latestMediaViews.map((s) => ({ ...s, priority: 2 as const })),
      // Only show Jellyfin suggested movies if StreamyStats recommendations are disabled
      ...(!settings?.streamyStatsMovieRecommendations
        ? [
            {
              title: t("home.suggested_movies"),
              queryKey: ["home", "suggestedMovies", user?.Id],
              queryFn: async ({ pageParam = 0 }: { pageParam?: number }) =>
                (
                  await getSuggestionApi(api).getSuggestions({
                    userId: user?.Id,
                    startIndex: pageParam,
                    limit: 10,
                    mediaType: ["Video"],
                    type: ["Movie"],
                  })
                ).data.Items || [],
              type: "InfiniteScrollingCollectionList" as const,
              orientation: "vertical" as const,
              pageSize: 10,
              priority: 2 as const,
            },
          ]
        : []),
    ];
    return ss;
  }, [
    api,
    user?.Id,
    latestMediaLibraries,
    t,
    settings?.streamyStatsMovieRecommendations,
    settings.mergeNextUpAndContinueWatching,
    settings.showUpcomingOnHome,
  ]);

  const customSections = useMemo(() => {
    if (!api || !user?.Id || !homeSections) return [];
    const ss: Section[] = [];
    const priorities = customSectionPriorities(homeSections);
    homeSections.forEach((section, index) => {
      const id = section.title || `section-${index}`;
      const pageSize = 10;
      ss.push({
        title: t(`${id}`),
        queryKey: ["home", "custom", String(index), section.title ?? null],
        queryFn: ({ pageParam = 0 }) =>
          fetchCustomHomeSection(api, {
            section,
            index,
            userId: user?.Id,
            pageParam,
            pageSize,
          }),
        type: "InfiniteScrollingCollectionList",
        orientation: section?.orientation || "vertical",
        pageSize,
        hideWhileLoading: isEventHomeSection(section),
        priority: priorities[index],
      });
    });
    return ss;
  }, [api, user?.Id, homeSections, t]);

  // While the plugin's rows are first asked for, no rows: the app's own would
  // load only to be replaced.
  const sections =
    homeScreenSections.sections === undefined
      ? []
      : homeSections
        ? customSections
        : defaultSections;

  // Get all high priority section keys and check if all have loaded
  const highPrioritySectionKeys = useMemo(() => {
    return sections
      .filter((s) => s.priority === 1)
      .map((s) => sectionKey(s.queryKey));
  }, [sections]);

  const allHighPriorityLoaded = useMemo(() => {
    return highPrioritySectionKeys.every((key) => loadedSections.has(key));
  }, [highPrioritySectionKeys, loadedSections]);

  // Whether the rows Home first shows were already in the persisted cache,
  // or wait for the server; asked once, when the rows are first known.
  useEffect(() => {
    if (sections.length === 0) return;
    markStartup("rowsKnown");
    if (startupDetails.current.highPriorityRows !== undefined) return;
    const highPriority = sections.filter((s) => s.priority === 1);
    startupDetails.current.rowsFromPlugin = !!homeSections;
    startupDetails.current.highPriorityRows = highPriority.length;
    startupDetails.current.highPriorityRowsCached = highPriority.filter(
      (s) => queryClient.getQueryData(s.queryKey) !== undefined,
    ).length;
    // Which row it is, and what the cache held for it at launch.
    startupDetails.current.highPriorityRowsAtLaunch = highPriority.map((s) => {
      const state = queryClient.getQueryState(s.queryKey);
      return {
        row: startupRowName(s.queryKey),
        cached: state?.data !== undefined,
        cachedStatus: state?.status,
      };
    });
  }, [sections, homeSections, queryClient]);

  // Before the plugin answers, `sections` is empty and every() is vacuously
  // true; the rows Home waits for are only known once there are some. The
  // offline and server-check screens below are not Home either.
  useHomeStartupMark(
    !!isConnected &&
      serverConnected === true &&
      !l1 &&
      !e1 &&
      sections.length > 0 &&
      allHighPriorityLoaded,
    startupDetails.current,
  );

  const markSectionLoaded = useCallback(
    (queryKey: (string | undefined | null)[]) => {
      const key = sectionKey(queryKey);
      markStartup("firstRowLoaded");
      recordStartupRowLoad(queryKey);
      setLoadedSections((prev) => {
        if (prev.has(key)) return prev;
        return new Set(prev).add(key);
      });
    },
    [],
  );

  if (!isConnected || serverConnected !== true) {
    let title = "";
    let subtitle = "";

    if (!isConnected) {
      title = t("home.no_internet");
      subtitle = t("home.no_internet_message");
    } else if (serverConnected === null) {
      title = t("home.checking_server_connection");
      subtitle = t("home.checking_server_connection_message");
    } else if (!serverConnected) {
      title = t("home.server_unreachable");
      subtitle = t("home.server_unreachable_message");
    }
    return (
      <View className='flex flex-col items-center justify-center h-full -mt-6 px-8'>
        <Text className='text-3xl font-bold mb-2'>{title}</Text>
        <Text className='text-center opacity-70'>{subtitle}</Text>

        <View className='mt-4'>
          {!Platform.isTV && (
            <Button
              color='accent'
              onPress={() => router.push("/(auth)/downloads")}
              justify='center'
              iconRight={
                <Ionicons name='arrow-forward' size={20} color='white' />
              }
            >
              {t("home.go_to_downloads")}
            </Button>
          )}

          <Button
            color='black'
            onPress={retryCheck}
            justify='center'
            className='mt-2'
            iconRight={
              retryLoading ? null : (
                <Ionicons name='refresh' size={20} color='white' />
              )
            }
          >
            {retryLoading ? (
              <ActivityIndicator size='small' color='white' />
            ) : (
              t("home.retry")
            )}
          </Button>
        </View>
      </View>
    );
  }

  if (e1)
    return (
      <View className='flex flex-col items-center justify-center h-full -mt-6'>
        <Text className='text-3xl font-bold mb-2'>{t("home.oops")}</Text>
        <Text className='text-center opacity-70'>
          {t("home.error_message")}
        </Text>
      </View>
    );

  if (l1)
    return (
      <View className='justify-center items-center h-full'>
        <Loader />
      </View>
    );

  return (
    <ScrollView
      ref={scrollRef}
      nestedScrollEnabled
      contentInsetAdjustmentBehavior='automatic'
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={refetch}
          tintColor='white'
          colors={["white"]}
        />
      }
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingBottom: 16,
      }}
    >
      <View
        className='flex flex-col'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        <HomeHeroCarousel bleedTop={heroBleedTop} />
        {sections.map((section, index) => {
          // Render Streamystats sections after Recently Added sections
          // For default sections: place after Recently Added, before Suggested Movies (if present)
          // For custom sections: place at the very end
          const hasSuggestedMovies =
            !settings?.streamyStatsMovieRecommendations && !homeSections;
          const streamystatsIndex =
            sections.length - 1 - (hasSuggestedMovies ? 1 : 0);
          const hasStreamystatsContent =
            settings.streamyStatsMovieRecommendations ||
            settings.streamyStatsSeriesRecommendations ||
            settings.streamyStatsPromotedWatchlists;
          const streamystatsSections =
            index === streamystatsIndex && hasStreamystatsContent ? (
              <View
                key='streamystats-sections'
                className='flex flex-col space-y-4'
                style={{ marginTop: HOME_ROW_SPACING }}
              >
                {settings.streamyStatsMovieRecommendations && (
                  <StreamystatsRecommendations
                    title={t(
                      "home.settings.plugins.streamystats.recommended_movies",
                    )}
                    type='Movie'
                    enabled={allHighPriorityLoaded}
                  />
                )}
                {settings.streamyStatsSeriesRecommendations && (
                  <StreamystatsRecommendations
                    title={t(
                      "home.settings.plugins.streamystats.recommended_series",
                    )}
                    type='Series'
                    enabled={allHighPriorityLoaded}
                  />
                )}
                {settings.streamyStatsPromotedWatchlists && (
                  <StreamystatsPromotedWatchlists
                    enabled={allHighPriorityLoaded}
                  />
                )}
              </View>
            ) : null;
          if (section.type === "InfiniteScrollingCollectionList") {
            const isHighPriority = section.priority === 1;
            const openSection = () => {
              setSectionPage({
                title: section.title ?? "",
                queryKey: section.queryKey,
                queryFn: section.browse?.queryFn ?? section.queryFn,
                pageSize: section.browse?.pageSize ?? section.pageSize ?? 10,
                orientation: section.orientation,
              });
              router.push("/(auth)/(tabs)/(home)/section");
            };
            return (
              <View key={sectionKey(section.queryKey)}>
                <InfiniteScrollingCollectionList
                  style={{ marginTop: HOME_ROW_SPACING }}
                  title={section.title}
                  queryKey={section.queryKey}
                  queryFn={section.queryFn}
                  orientation={section.orientation}
                  hideIfEmpty
                  pageSize={section.pageSize}
                  enabled={isHighPriority || allHighPriorityLoaded}
                  onLoaded={
                    isHighPriority
                      ? () => markSectionLoaded(section.queryKey)
                      : undefined
                  }
                  onPressTitle={openSection}
                  showParentTitle={section.showParentTitle}
                  hideWhileLoading={section.hideWhileLoading}
                />
                {streamystatsSections}
              </View>
            );
          }
          if (section.type === "MediaListSection") {
            return (
              <View
                key={sectionKey(section.queryKey)}
                style={{ marginTop: HOME_ROW_SPACING }}
              >
                <MediaListSection
                  queryKey={section.queryKey}
                  queryFn={section.queryFn}
                />
                {streamystatsSections}
              </View>
            );
          }
          return null;
        })}
      </View>
    </ScrollView>
  );
};

// Exported component that renders TV or mobile version based on platform
export const Home = () => {
  if (Platform.isTV && HomeTV) {
    return <HomeTV />;
  }
  return <HomeMobile />;
};
