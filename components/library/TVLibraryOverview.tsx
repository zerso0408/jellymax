import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi, getLiveTvApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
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
import { TVSegmentedControl } from "@/components/tv/TVSegmentedControl";
import {
  LIBRARY_OVERVIEW_PAGE_SIZE,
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
  type LibraryOverviewSection,
  libraryHasOverview,
} from "@/utils/library/libraryOverview";
import { requestTVFocus } from "@/utils/requestTVFocus";
import { scaleSize } from "@/utils/scaleSize";

type SeeAll = { sortBy: SortByOption; sortOrder: SortOrderOption };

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
        })
      ).data.TotalRecordCount;
    },
    enabled: !!api && !!user?.Id && !!library.Id,
    staleTime: 60 * 1000,
  });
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
  const [segmentFocused, setSegmentFocused] = useState(false);
  const selectedRef = useCallback(
    (node: ViewInstance | null) => {
      setSegmentRef(node);
      if (typeof entryRef === "function") entryRef(node);
      else if (entryRef) entryRef.current = node;
    },
    [entryRef],
  );
  const sections = useMemo(
    () => getLibraryOverviewSections(library),
    [library],
  );

  // "All" shows the full grid here in the pane, beside the libraries; a
  // row's "See all" opens it in that row's order.
  const [mode, setMode] = useState<
    { kind: "overview" } | { kind: "all"; seeAll?: SeeAll }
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
    (seeAll?: SeeAll) => {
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

  // Centred above the grid's toolbar in "All", as tvOS places a page's segments.
  const segments = (
    <View style={{ alignItems: "center", marginBottom: sizes.gaps.large }}>
      {segmentControl}
    </View>
  );

  // The name sits beside the segments, on their line: the side columns share
  // the room left and right of them, so the segments stay centred.
  const header = (
    <View
      style={{
        paddingHorizontal: sizes.padding.horizontal,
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
        <View style={{ flex: 1 }} />
      </View>
      {/* Off while the segments hold the focus, or down would lead back. */}
      {segmentRef && (
        <TVFocusGuideView
          destinations={[segmentRef]}
          enabled={!segmentFocused}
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
          onPressSeeAll={seeAll ? () => openLibrary(seeAll) : undefined}
          style={{ marginBottom: sizes.gaps.large }}
        />
      );
    },
    [api, user, library.Id, openLibrary, sizes.gaps.large, t],
  );

  if (!hasOverview) {
    const backdrop = getItemImageUrl(api, library, "backdrop", {
      width: width - sizes.padding.horizontal * 2,
      height: ((width - sizes.padding.horizontal * 2) * 9) / 16,
    });
    return (
      <View style={{ flex: 1 }}>
        {header}
        {backdrop && (
          <Image
            source={{ uri: backdrop }}
            style={{
              marginHorizontal: sizes.padding.horizontal,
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

  if (mode.kind === "all") {
    return (
      // The pane is as wide as the sidebar leaves it, folded or not.
      <View
        testID='tv-library-all'
        style={{ height }}
        onLayout={({ nativeEvent: { layout } }) => setAllWidth(layout.width)}
      >
        {allWidth !== undefined && (
          <LibraryPage
            key={JSON.stringify(mode.seeAll ?? {})}
            params={{ libraryId: library.Id!, ...mode.seeAll }}
            embedded={{ width: allWidth, height, header: segments }}
          />
        )}
      </View>
    );
  }

  return (
    <FlatList
      data={sections}
      keyExtractor={(section) => section.id}
      renderItem={renderSection}
      ListHeaderComponent={header}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews={false}
      style={{ height }}
      contentContainerStyle={{ paddingBottom: sizes.gaps.large * 2 }}
    />
  );
};
