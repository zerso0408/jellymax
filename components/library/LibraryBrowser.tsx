import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useQuery } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { useAtom, useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Platform,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";
import { LibraryPage } from "@/app/(auth)/(tabs)/(libraries)/[libraryId]";
import { Text } from "@/components/common/Text";
import { itemRouter } from "@/components/common/TouchableItemRouter";
import { InfiniteScrollingCollectionList } from "@/components/home/InfiniteScrollingCollectionList";
import { Loader } from "@/components/Loader";
import { LIBRARY_OVERVIEW_PAGE_SIZE } from "@/constants/LibraryOverview";
import { TAB_HEIGHT } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { libraryIcon } from "@/utils/library/libraryIcon";
import {
  fetchLibraryRecommendations,
  getLibraryOverviewSections,
  type LibraryOverviewSection,
  libraryHasOverview,
} from "@/utils/library/libraryOverview";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";
import { LibraryGenres } from "./LibraryGenres";
import { LibraryModeSwitch } from "./LibraryModeSwitch";
import { LibrarySidebarFrame } from "./LibrarySidebar";

type SeeAll = { sortBy: SortByOption; sortOrder: SortOrderOption };
/** How "All" opens: a row's sort, or a genre from the Genres row. */
type AllParams = Partial<SeeAll> & { genre?: string };
type Mode = { kind: "overview" } | { kind: "all"; seeAll?: AllParams };

/**
 * The phone's Libraries tab: the libraries as a bar across the top, and the
 * one picked below it, its overview rows or its full list, as on TV. A
 * browser or desktop window has the width for TV's sidebar instead of the bar.
 */
export const LibraryBrowser: React.FC = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { hasSidebar } = useSidebarPane();

  const { libraries, isLoading } = useUserLibraries();

  const [selectedId, setSelectedId] = useAtom(selectedLibraryIdAtom);
  const selected =
    libraries.find((library) => library.Id === selectedId) ??
    libraries.find(opensInLibraryTab);

  // Kept with its library: the sidebar of a music or book page picks another
  // one without passing through here, and that one opens on its overview.
  const [modeOf, setModeOf] = useState<{ libraryId?: string; mode: Mode }>();
  const mode: Mode =
    modeOf && modeOf.libraryId === selected?.Id
      ? modeOf.mode
      : { kind: "overview" };
  const selectedLibraryId = selected?.Id;
  const setMode = useCallback(
    (next: Mode) => setModeOf({ libraryId: selectedLibraryId, mode: next }),
    [selectedLibraryId],
  );
  const hasOverview = !!selected && libraryHasOverview(selected);
  const showsAll = !hasOverview || mode.kind === "all";

  const pick = useCallback(
    (library: BaseItemDto) => {
      if (!opensInLibraryTab(library)) {
        router.push(itemRouter(library, "(libraries)") as never);
        return;
      }
      setSelectedId(library.Id!);
      setModeOf(undefined);
    },
    [router, setSelectedId],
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

  const modeSwitch = hasOverview && (
    <LibraryModeSwitch
      compact={hasSidebar}
      segments={[
        { key: "overview", label: t("library.overview.title") },
        { key: "all", label: t("library.overview.all") },
      ]}
      selected={mode.kind}
      onSelect={(key) =>
        setMode(key === "all" ? { kind: "all" } : { kind: "overview" })
      }
    />
  );

  const header = hasSidebar ? (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 20,
        paddingHorizontal: 16,
        paddingTop: 16,
      }}
    >
      <Text numberOfLines={1} className='text-2xl font-bold shrink'>
        {selected?.Name}
      </Text>
      {modeSwitch}
    </View>
  ) : (
    <View className='pb-2'>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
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
                name={libraryIcon(library)}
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
      {modeSwitch}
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
    [api, user, selected, t, setMode],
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

  const content = showsAll ? (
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
  ) : (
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

  return (
    <LibrarySidebarFrame selectedId={selected.Id} onPick={pick}>
      {content}
    </LibrarySidebarFrame>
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
