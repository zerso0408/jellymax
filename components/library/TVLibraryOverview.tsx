import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi, getLiveTvApi } from "@jellyfin/sdk/lib/utils/api";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  TVFocusGuideView,
  View,
  type ViewInstance,
} from "react-native";
import { LibraryPage } from "@/app/(auth)/(tabs)/(libraries)/[libraryId]";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { InfiniteScrollingCollectionList } from "@/components/home/InfiniteScrollingCollectionList.tv";
import { TV_ALPHABET_RAIL_WIDTH } from "@/components/tv/TVAlphabetRail";
import { TVSegmentedControl } from "@/components/tv/TVSegmentedControl";
import {
  LIBRARY_OVERVIEW_PAGE_SIZE,
  TV_LIBRARY_PANE_PADDING,
  TV_LIBRARY_SEGMENT_FOCUS_DELAY_MS,
} from "@/constants/LibraryOverview";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { ITEM_TYPE_BY_COLLECTION } from "@/utils/library/libraryItemsQuery";
import {
  fetchLibraryRecommendations,
  getLibraryOverviewSections,
  type LibraryOverviewRow,
  type LibraryOverviewSection,
  libraryHasOverview,
  REPEAT_CANDIDATE_ROW_IDS,
  withoutRepeatedRows,
} from "@/utils/library/libraryOverview";
import { requestTVFocus } from "@/utils/requestTVFocus";
import { scaleSize } from "@/utils/scaleSize";
import { TVLibraryGenres } from "./TVLibraryGenres";
import {
  TVLibraryActionButton,
  type TVLibraryToolbarAction,
} from "./TVLibraryToolbar";

type SeeAll = { sortBy: SortByOption; sortOrder: SortOrderOption };
/** How "All" opens: a row's sort, or a genre from the Genres row. */
type AllParams = Partial<SeeAll> & { genre?: string };

/** Steps the pane back one level; false when it is at its top already. */
export type TVLibraryOverviewBack = () => boolean;

interface Props {
  library: BaseItemDto;
  /** The pane's first button, where the sidebar's select moves the focus. */
  entryRef: React.Ref<ViewInstance>;
  /** How wide the pane is, for the backdrop of a library without rows. */
  width: number;
  /**
   * How tall the pane is. The lists take it as their own: in the pane's focus
   * guide a flexed list measures nothing and never scrolls to the focus.
   */
  height: number;
  /** Where the pane leaves its back step, for the browser's back press. */
  backRef?: React.RefObject<TVLibraryOverviewBack | null>;
  /** The focus came into the pane, on its segments. */
  onFocusEnter?: () => void;
}

const COUNT_LABEL_KEYS: Partial<
  Record<NonNullable<BaseItemDto["CollectionType"]>, string>
> = {
  movies: "library.item_types.movies",
  tvshows: "library.item_types.series",
  boxsets: "library.item_types.boxsets",
  playlists: "library.item_types.playlists",
  livetv: "live_tv.tabs.channels",
};

/** How many titles the header names: the library's own kind, as its grid. */
const useLibraryCount = (library: BaseItemDto) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: ["library-overview", library.Id, "count", user?.Id],
    queryFn: async () => {
      // Channels are not children of the Live TV view.
      if (library.CollectionType === "livetv") {
        return (
          await getLiveTvApi(api!).getLiveTvChannels({
            userId: user?.Id,
            limit: 0,
          })
        ).data.TotalRecordCount;
      }
      const itemType = library.CollectionType
        ? ITEM_TYPE_BY_COLLECTION[library.CollectionType]
        : undefined;
      return (
        await getLibraryApi(api!).getItems({
          userId: user?.Id,
          parentId: library.Id,
          recursive: true,
          limit: 0,
          includeItemTypes: itemType ? [itemType] : undefined,
          // Movies in a collection are counted as it, and a Movie count drops
          // them: the grid lists them one by one, so the count does too.
          ...(itemType === "Movie" ? { collapseBoxSetItems: false } : {}),
        })
      ).data.TotalRecordCount;
    },
    enabled: !!api && !!user?.Id && !!library.Id,
    staleTime: 60 * 1000,
  });
};

/**
 * The ids on the first page of Recently added and of each row that could
 * only repeat it, to hide those that do (withoutRepeatedRows). Asked apart
 * from the rows' own lists, whose cache holds pages of another shape.
 */
const useFirstPageIds = (
  library: BaseItemDto,
  sections: LibraryOverviewSection[],
) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const rows = sections.filter(
    (section): section is LibraryOverviewRow =>
      section.id === "recentlyAdded" ||
      (REPEAT_CANDIDATE_ROW_IDS as readonly string[]).includes(section.id),
  );
  const results = useQueries({
    queries: rows.map((row) => ({
      queryKey: ["library-overview", library.Id, "first-ids", row.id, user?.Id],
      queryFn: async () =>
        (
          await row.fetch({
            api: api!,
            userId: user!.Id!,
            libraryId: library.Id!,
            startIndex: 0,
          })
        ).flatMap((item) => (item.Id ? [item.Id] : [])),
      enabled: !!api && !!user?.Id && !!library.Id,
      staleTime: 60 * 1000,
    })),
  });
  const ids: Partial<Record<string, string[]>> = {};
  rows.forEach((row, index) => {
    ids[row.id] = results[index]?.data;
  });
  return ids;
};

/**
 * The movie library's "Because you watched" rows. They come in one answer,
 * so each row is handed its items and has no second page.
 */
const TVLibraryRecommendations: React.FC<{ libraryId: string }> = ({
  libraryId,
}) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();
  const sizes = useScaledTVSizes();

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
    <>
      {data?.map((recommendation) => (
        <InfiniteScrollingCollectionList
          horizontalPadding={TV_LIBRARY_PANE_PADDING}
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
          style={{ marginBottom: sizes.gaps.large }}
        />
      ))}
    </>
  );
};

/**
 * The right side of the TV Libraries tab: what the library the sidebar is on
 * holds. A movie or show library shows its rows, as a Plex library opens on
 * Recommended; every other library a picture and a button to open it.
 * "All" opens the library's full grid, with its filters and the letter jump.
 */
export const TVLibraryOverview: React.FC<Props> = ({
  library,
  entryRef,
  width,
  height,
  backRef,
  onFocusEnter,
}) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const router = useRouter();
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const { data: count } = useLibraryCount(library);

  const hasOverview = libraryHasOverview(library);

  // The segments sit centred, the first poster at the left edge, so up from
  // it would find the tab bar first; a guide across the pane sends it to the
  // segments. Held in state: a guide learns its destination by re-rendering.
  const [segmentRef, setSegmentRef] = useState<ViewInstance | null>(null);
  const [allWidth, setAllWidth] = useState<number>();
  const [headerHeight, setHeaderHeight] = useState<number>();
  const [segmentFocused, setSegmentFocused] = useState(false);
  // The grid's shuffle and suggestion, and whether one of them has the focus.
  const [headerActions, setHeaderActions] = useState<TVLibraryToolbarAction[]>(
    [],
  );
  const [focusedAction, setFocusedAction] = useState<string | null>(null);
  const selectedRef = useCallback(
    (node: ViewInstance | null) => {
      setSegmentRef(node);
      if (typeof entryRef === "function") entryRef(node);
      else if (entryRef) entryRef.current = node;
    },
    [entryRef],
  );
  const allSections = useMemo(
    () => getLibraryOverviewSections(library),
    [library],
  );
  // A filter over a handful of rows: cheap enough to run on each render.
  const sections = withoutRepeatedRows(
    allSections,
    useFirstPageIds(library, allSections),
  );

  // "All" shows the full grid here in the pane, beside the libraries; a
  // row's "See all" opens it in that row's order.
  const [mode, setMode] = useState<
    { kind: "overview" } | { kind: "all"; seeAll?: AllParams }
  >({ kind: "overview" });
  // The segments are drawn anew with the other half of the pane, so the focus
  // they had moves onto the new ones once they are there.
  const [pendingSegmentFocus, setPendingSegmentFocus] = useState(false);
  useEffect(() => {
    if (!pendingSegmentFocus || !segmentRef) return;
    const timer = setTimeout(() => {
      setPendingSegmentFocus(false);
      requestTVFocus(segmentRef);
    }, TV_LIBRARY_SEGMENT_FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pendingSegmentFocus, segmentRef]);
  const showMode = useCallback((next: typeof mode) => {
    setMode(next);
    setPendingSegmentFocus(true);
  }, []);

  // From the full grid back to the rows, the focus on the segments again.
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => {
      if (mode.kind !== "all") return false;
      showMode({ kind: "overview" });
      return true;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, mode.kind, showMode]);

  const onSegmentFocusChange = useCallback(
    (focused: boolean) => {
      setSegmentFocused(focused);
      if (focused) onFocusEnter?.();
    },
    [onFocusEnter],
  );

  const openLibrary = useCallback(
    (seeAll?: AllParams) => {
      if (library.CollectionType === "livetv") {
        router.push("/(auth)/(tabs)/(libraries)/livetv/programs");
        return;
      }
      if (hasOverview) {
        showMode({ kind: "all", seeAll });
        return;
      }
      router.push({
        pathname: "/(auth)/(tabs)/(libraries)/[libraryId]",
        params: { libraryId: library.Id!, ...seeAll },
      });
    },
    [library.CollectionType, library.Id, router, hasOverview, showMode],
  );

  const countLabelKey =
    (library.CollectionType && COUNT_LABEL_KEYS[library.CollectionType]) ||
    "library.item_types.items";

  const segmentControl = hasOverview ? (
    <TVSegmentedControl
      segments={[
        { key: "overview", label: t("library.overview.title") },
        { key: "all", label: t("library.overview.all") },
      ]}
      selected={mode.kind}
      selectedRef={selectedRef}
      onFocusChange={onSegmentFocusChange}
      onSelect={(key) => {
        if (key === mode.kind) return;
        if (key === "all") openLibrary();
        else showMode({ kind: "overview" });
      }}
    />
  ) : (
    <TVSegmentedControl
      segments={[{ key: "open", label: t("library.overview.open") }]}
      selected='open'
      selectedRef={selectedRef}
      onFocusChange={onSegmentFocusChange}
      onSelect={() => openLibrary()}
    />
  );

  // The name sits beside the segments, on their line: the side columns share
  // the room left and right of them, so the segments stay centred. Pinned
  // above both views, so neither the name nor the segments move when the
  // pane switches between the rows and the grid.
  const header = (
    <View
      style={{
        paddingHorizontal: TV_LIBRARY_PANE_PADDING,
        marginBottom: sizes.gaps.large,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginBottom: sizes.gaps.large,
        }}
      >
        <View style={{ flex: 1, paddingRight: sizes.gaps.large }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: typography.title,
              fontWeight: "700",
              color: "#FFFFFF",
            }}
          >
            {library.Name}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: typography.callout,
              color: "rgba(255,255,255,0.6)",
              marginTop: scaleSize(4),
              // Keeps the line's height while the count loads.
              opacity: count === undefined ? 0 : 1,
            }}
          >
            {count ?? 0} {t(countLabelKey)}
          </Text>
        </View>
        {segmentControl}
        {/* Its own view: padding on the column would push the segments off the
            middle. */}
        <View style={{ flex: 1 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              gap: scaleSize(12),
              // Ends where the grid's own buttons do, left of the letters: past
              // them, a press down would land on the letters.
              paddingRight: TV_ALPHABET_RAIL_WIDTH,
            }}
          >
            {headerActions.map((action) => (
              <TVLibraryActionButton
                key={action.key}
                action={action}
                onFocus={() => setFocusedAction(action.key)}
                onBlur={() =>
                  setFocusedAction((key) => (key === action.key ? null : key))
                }
              />
            ))}
          </View>
        </View>
      </View>
      {/* Off while this line holds the focus, or down would lead back. */}
      {segmentRef && (
        <TVFocusGuideView
          destinations={[segmentRef]}
          enabled={!segmentFocused && !focusedAction}
          style={{ height: 1, width: "100%" }}
        />
      )}
    </View>
  );

  const renderSection = useCallback(
    ({ item: section }: { item: LibraryOverviewSection }) => {
      if (section.id === "recommendations") {
        return <TVLibraryRecommendations libraryId={library.Id!} />;
      }
      if (section.id === "genres") {
        return (
          <TVLibraryGenres
            library={library}
            onPressGenre={(genre) => openLibrary({ genre })}
          />
        );
      }
      const { seeAll } = section;
      return (
        <InfiniteScrollingCollectionList
          horizontalPadding={TV_LIBRARY_PANE_PADDING}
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
          onPressSeeAll={seeAll ? () => openLibrary(seeAll) : undefined}
          style={{ marginBottom: sizes.gaps.large }}
        />
      );
    },
    [api, user, library, openLibrary, sizes.gaps.large, t],
  );

  if (!hasOverview) {
    const backdrop = getItemImageUrl(api, library, "backdrop", {
      width: width - TV_LIBRARY_PANE_PADDING * 2,
      height: ((width - TV_LIBRARY_PANE_PADDING * 2) * 9) / 16,
    });
    return (
      <View style={{ flex: 1 }}>
        {header}
        {backdrop && (
          <Image
            source={{ uri: backdrop }}
            style={{
              marginHorizontal: TV_LIBRARY_PANE_PADDING,
              aspectRatio: 16 / 9,
              borderRadius: scaleSize(24),
              backgroundColor: "#1a1a1a",
            }}
            contentFit='cover'
            cachePolicy='memory-disk'
          />
        )}
      </View>
    );
  }

  return (
    <View style={{ height }}>
      <View
        testID='tv-library-header'
        onLayout={({ nativeEvent: { layout } }) =>
          setHeaderHeight(layout.height)
        }
      >
        {header}
      </View>
      {mode.kind === "all" ? (
        // The grid takes the room the header leaves, beside the sidebar
        // folded or not.
        <View
          testID='tv-library-all'
          style={{ flex: 1 }}
          onLayout={({ nativeEvent: { layout } }) => setAllWidth(layout.width)}
        >
          {allWidth !== undefined && headerHeight !== undefined && (
            <LibraryPage
              key={JSON.stringify(mode.seeAll ?? {})}
              params={{ libraryId: library.Id!, ...mode.seeAll }}
              embedded={{
                width: allWidth,
                height: height - headerHeight,
                setHeaderActions,
              }}
            />
          )}
        </View>
      ) : (
        <FlatList
          data={sections}
          keyExtractor={(section) => section.id}
          renderItem={renderSection}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={false}
          // A flexed list gets no height inside the TV list's focus wrapper.
          style={{ height: height - (headerHeight ?? 0) }}
          contentContainerStyle={{ paddingBottom: sizes.gaps.large * 2 }}
        />
      )}
    </View>
  );
};
