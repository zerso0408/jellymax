import { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  CollectionType,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getUserViewApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  TouchableOpacity,
  View,
} from "react-native";
import { LibraryPage } from "@/app/(auth)/(tabs)/(libraries)/[libraryId]";
import { Text } from "@/components/common/Text";
import {
  isBookLibrary,
  itemRouter,
} from "@/components/common/TouchableItemRouter";
import { InfiniteScrollingCollectionList } from "@/components/home/InfiniteScrollingCollectionList";
import { Loader } from "@/components/Loader";
import { LIBRARY_OVERVIEW_PAGE_SIZE } from "@/constants/LibraryOverview";
import { TAB_HEIGHT } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import {
  useOpenBookLibrary,
  usePrefetchBookLibraryKinds,
} from "@/hooks/useBooks";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import { useSettings } from "@/utils/atoms/settings";
import {
  fetchLibraryRecommendations,
  getLibraryOverviewSections,
  type LibraryOverviewSection,
  libraryHasOverview,
} from "@/utils/library/libraryOverview";
import { LibraryGenres } from "./LibraryGenres";
import { LibraryModeSwitch } from "./LibraryModeSwitch";

type SeeAll = { sortBy: SortByOption; sortOrder: SortOrderOption };
/** How "All" opens: a row's sort, or a genre from the Genres row. */
type AllParams = Partial<SeeAll> & { genre?: string };
type Mode = { kind: "overview" } | { kind: "all"; seeAll?: AllParams };
type IconName = React.ComponentProps<typeof Ionicons>["name"];

const ICONS: Partial<Record<CollectionType, IconName>> = {
  movies: "film-outline",
  tvshows: "tv-outline",
  music: "musical-notes-outline",
  books: "book-outline",
  homevideos: "videocam-outline",
  boxsets: "albums-outline",
  playlists: "list-outline",
  livetv: "radio-outline",
  musicvideos: "musical-notes-outline",
  photos: "images-outline",
};

const ROUTE_PREFIX = "/(auth)/(tabs)/(libraries)/";

/**
 * Whether a library opens on this page. Music, books and Live TV have
 * screens of their own, which the bar opens as the list before it did.
 */
const opensHere = (library: BaseItemDto) =>
  itemRouter(library, "(libraries)") === `${ROUTE_PREFIX}${library.Id}`;

/**
 * The phone's Libraries tab: the libraries as a bar across the top, and the
 * one picked below it, its overview rows or its full list, as on TV.
 */
export const LibraryBrowser: React.FC = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // Shared with TV and Home: one answer for every screen.
  const { data: userViews, isLoading } = useQuery({
    queryKey: ["user-views", user?.Id],
    queryFn: async () =>
      (await getUserViewApi(api!).getUserViews({ userId: user?.Id })).data
        .Items ?? [],
    staleTime: 60 * 1000,
    enabled: !!api && !!user?.Id,
  });

  const libraries = useMemo(
    () =>
      (userViews ?? []).filter(
        (library) => !settings?.hiddenLibraries?.includes(library.Id!),
      ),
    [userViews, settings?.hiddenLibraries],
  );

  // A books library opens on its audiobooks or its e-books, known before the tap.
  const bookLibraryIds = useMemo(
    () => libraries.filter(isBookLibrary).map((library) => library.Id!),
    [libraries],
  );
  usePrefetchBookLibraryKinds(bookLibraryIds);
  const openBookLibrary = useOpenBookLibrary();

  const [selectedId, setSelectedId] = useState<string>();
  // The bar sits in the list's header, and the list is built anew for each
  // library picked; the bar starts where it was left, not at its start.
  const barOffset = useRef(0);
  const barRef = useRef<ScrollViewInstance>(null);
  const selected =
    libraries.find((library) => library.Id === selectedId) ??
    libraries.find(opensHere);

  const [mode, setMode] = useState<Mode>({ kind: "overview" });
  const hasOverview = !!selected && libraryHasOverview(selected);
  const showsAll = !hasOverview || mode.kind === "all";

  const pick = useCallback(
    (library: BaseItemDto) => {
      if (isBookLibrary(library)) {
        openBookLibrary(library.Id!);
        return;
      }
      if (!opensHere(library)) {
        router.push(itemRouter(library, "(libraries)") as never);
        return;
      }
      setSelectedId(library.Id!);
      setMode({ kind: "overview" });
    },
    [router, openBookLibrary],
  );

  // The header's right slot belongs to the full list (Upcoming, Play All);
  // the overview has nothing to put there.
  useEffect(() => {
    if (!showsAll) navigation.setOptions({ headerRight: undefined });
  }, [showsAll, navigation]);

  const sections = useMemo(
    () => (selected ? getLibraryOverviewSections(selected) : []),
    [selected],
  );

  const header = (
    <View className='pb-2'>
      <ScrollView
        ref={barRef}
        testID='library-bar'
        horizontal
        showsHorizontalScrollIndicator={false}
        // iOS starts there; Android ignores contentOffset, the first content
        // size scrolls it there.
        contentOffset={{ x: barOffset.current, y: 0 }}
        onContentSizeChange={() => {
          if (Platform.OS === "android" && barOffset.current > 0) {
            barRef.current?.scrollTo({ x: barOffset.current, animated: false });
          }
        }}
        onScroll={(event) => {
          barOffset.current = event.nativeEvent.contentOffset.x;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingLeft: insets.left + 16,
          paddingRight: insets.right + 16,
          gap: 8,
          paddingTop: Platform.OS === "android" ? 12 : 4,
        }}
      >
        {libraries.map((library) => {
          const isSelected = library.Id === selected?.Id;
          return (
            <TouchableOpacity
              key={library.Id}
              accessibilityRole='button'
              accessibilityState={{ selected: isSelected }}
              onPress={() => pick(library)}
              className={`flex-row items-center px-4 py-2 rounded-full ${
                isSelected ? "bg-white" : "bg-neutral-800"
              }`}
            >
              <Ionicons
                name={
                  (library.CollectionType &&
                    ICONS[library.CollectionType as CollectionType]) ||
                  "folder-outline"
                }
                size={16}
                color={isSelected ? "#000000" : "#D4D4D4"}
              />
              <Text
                numberOfLines={1}
                className={`ml-2 text-sm font-semibold ${
                  isSelected ? "text-black" : "text-neutral-200"
                }`}
              >
                {library.Name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {hasOverview && (
        <LibraryModeSwitch
          segments={[
            { key: "overview", label: t("library.overview.title") },
            { key: "all", label: t("library.overview.all") },
          ]}
          selected={mode.kind}
          onSelect={(key) =>
            setMode(key === "all" ? { kind: "all" } : { kind: "overview" })
          }
        />
      )}
    </View>
  );

  const renderSection = useCallback(
    ({ item: section }: { item: LibraryOverviewSection }) => {
      if (!selected?.Id) return null;
      if (section.id === "recommendations") {
        return <LibraryRecommendations libraryId={selected.Id} />;
      }
      if (section.id === "genres") {
        return (
          <LibraryGenres
            library={selected}
            onPressGenre={(genre) =>
              setMode({ kind: "all", seeAll: { genre } })
            }
          />
        );
      }
      const { seeAll } = section;
      return (
        <InfiniteScrollingCollectionList
          title={t(section.titleKey)}
          orientation={section.orientation}
          queryKey={["library-overview", selected.Id, section.id, user?.Id]}
          queryFn={({ pageParam }) =>
            section.fetch({
              api: api!,
              userId: user!.Id!,
              libraryId: selected.Id!,
              startIndex: pageParam,
            })
          }
          pageSize={LIBRARY_OVERVIEW_PAGE_SIZE}
          enabled={!!api && !!user?.Id}
          hideIfEmpty
          // The title opens the full list, as Home's rows open theirs.
          onPressTitle={
            seeAll ? () => setMode({ kind: "all", seeAll }) : undefined
          }
        />
      );
    },
    [api, user, selected, t],
  );

  if (isLoading && libraries.length === 0) {
    return (
      <View className='flex-1 items-center justify-center'>
        <Loader />
      </View>
    );
  }

  if (!selected) {
    return (
      <View className='flex-1 items-center justify-center'>
        <Text className='text-lg text-neutral-500'>
          {t("library.no_libraries_found")}
        </Text>
      </View>
    );
  }

  if (showsAll) {
    return (
      <LibraryPage
        key={`${selected.Id}|${JSON.stringify(
          mode.kind === "all" ? (mode.seeAll ?? {}) : {},
        )}`}
        params={{
          libraryId: selected.Id!,
          ...(mode.kind === "all" ? mode.seeAll : undefined),
        }}
        listHeader={header}
      />
    );
  }

  return (
    <FlatList
      key={selected.Id}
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
