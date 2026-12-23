import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  type QueryFunction,
  type QueryKey,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { useSegments } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  useWindowDimensions,
  View,
  type ViewInstance,
  type ViewProps,
} from "react-native";
import { Text } from "@/components/common/Text";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { TVFocusablePoster } from "@/components/tv/TVFocusablePoster";
import { TVGlassFill, tvUsesGlass } from "@/components/tv/TVGlass";
import { TVPosterCard } from "@/components/tv/TVPosterCard";
import { TVRowEndFocusGuide } from "@/components/tv/TVRowEndFocusGuide";
import { useScaledTVPosterSizes } from "@/constants/TVPosterSizes";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { useSettings } from "@/utils/atoms/settings";
import { recentlyAddedSeeAllParams } from "@/utils/library/seeAll";
import { scaleSize } from "@/utils/scaleSize";

// Extra padding to accommodate scale animation (1.05x) and glow shadow
const _SCALE_PADDING = scaleSize(20);

interface Props extends ViewProps {
  title?: string | null;
  orientation?: "horizontal" | "vertical";
  disabled?: boolean;
  queryKey: QueryKey;
  queryFn: QueryFunction<BaseItemDto[], QueryKey, number>;
  displayShowName?: boolean;
  hideIfEmpty?: boolean;
  /** Nothing, not even a placeholder, until the row knows it has items. */
  hideWhileLoading?: boolean;
  pageSize?: number;
  /**
   * Draws the "See all" card and opens what it calls. Without it the card
   * opens `parentId`'s library sorted by most recently added.
   */
  onPressSeeAll?: () => void;
  enabled?: boolean;
  isFirstSection?: boolean;
  onItemFocus?: (item: BaseItemDto) => void;
  parentId?: string;
  collectionType?: BaseItemDto["CollectionType"];
  /** The row's inset on both sides; the screen's standard one by default. */
  horizontalPadding?: number;
}

type Typography = ReturnType<typeof useScaledTVTypography>;
type PosterSizes = ReturnType<typeof useScaledTVPosterSizes>;

// TV-specific "See All" card for end of lists
const TVSeeAllCard: React.FC<{
  onPress: () => void;
  orientation: "horizontal" | "vertical";
  disabled?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  typography: Typography;
  posterSizes: PosterSizes;
  refSetter?: (ref: ViewInstance | null) => void;
}> = ({
  onPress,
  orientation,
  disabled,
  onFocus,
  onBlur,
  typography,
  posterSizes,
  refSetter,
}) => {
  const { t } = useTranslation();
  const width =
    orientation === "horizontal" ? posterSizes.episode : posterSizes.poster;
  const aspectRatio = orientation === "horizontal" ? 16 / 9 : 10 / 15;

  return (
    <View style={{ width }}>
      <TVFocusablePoster
        refSetter={refSetter}
        onPress={onPress}
        disabled={disabled}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        <View
          style={{
            width,
            aspectRatio,
            borderRadius: scaleSize(24),
            justifyContent: "center",
            alignItems: "center",
            borderWidth: tvUsesGlass ? 0 : 1,
            borderColor: "rgba(255, 255, 255, 0.15)",
          }}
        >
          <TVGlassFill
            borderRadius={scaleSize(24)}
            fallback='rgba(255, 255, 255, 0.08)'
          />
          <Ionicons
            name='arrow-forward'
            size={scaleSize(32)}
            color='white'
            style={{ marginBottom: scaleSize(8) }}
          />
          <Text
            style={{
              fontSize: typography.callout,
              color: "#FFFFFF",
              fontWeight: "600",
            }}
          >
            {t("common.seeAll", { defaultValue: "See all" })}
          </Text>
        </View>
      </TVFocusablePoster>
    </View>
  );
};

const InfiniteScrollingCollectionListComponent: React.FC<Props> = ({
  title,
  orientation = "vertical",
  disabled = false,
  queryFn,
  queryKey,
  displayShowName,
  hideIfEmpty = false,
  hideWhileLoading = false,
  pageSize = 10,
  onPressSeeAll,
  enabled = true,
  isFirstSection = false,
  onItemFocus,
  parentId,
  collectionType,
  horizontalPadding: horizontalPaddingProp,
  ...props
}) => {
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const horizontalPadding = horizontalPaddingProp ?? sizes.padding.horizontal;
  const posterSizes = sizes.posters;
  const ITEM_GAP = sizes.gaps.item;
  const effectivePageSize = Math.max(1, pageSize);
  const router = useRouter();
  const { showItemActions } = useTVItemActionModal();
  const segments = useSegments();
  const from = (segments as string[])[2] || "(home)";

  const flatListRef = useRef<FlatList<BaseItemDto>>(null);

  // Pass through focus callbacks without tracking internal state
  const handleItemFocus = useCallback(
    (item: BaseItemDto) => {
      onItemFocus?.(item);
    },
    [onItemFocus],
  );

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: queryKey,
      queryFn: ({ pageParam = 0, ...context }) =>
        queryFn({ ...context, queryKey, pageParam }),
      getNextPageParam: (lastPage, allPages) => {
        if (lastPage.length < effectivePageSize) {
          return undefined;
        }
        return allPages.reduce((acc, page) => acc + page.length, 0);
      },
      initialPageParam: 0,
      staleTime: 60 * 1000,
      refetchInterval: 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      enabled,
    });

  const { t } = useTranslation();
  const { settings } = useSettings();

  const allItems = useMemo(() => {
    const items = data?.pages.flat() ?? [];
    const seen = new Set<string>();
    const deduped: BaseItemDto[] = [];

    for (const item of items) {
      const id = item.Id;
      if (!id) continue;
      if (seen.has(id)) continue;
      seen.add(id);
      deduped.push(item);
    }

    return deduped;
  }, [data]);

  const { width: windowWidth } = useWindowDimensions();
  const itemWidth =
    orientation === "horizontal" ? posterSizes.episode : posterSizes.poster;
  const stride = itemWidth + ITEM_GAP;
  const visibleCardCount = Math.max(
    4,
    Math.ceil((windowWidth - horizontalPadding) / stride) + 1,
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<BaseItemDto> | null | undefined, index: number) => ({
      length: stride,
      offset: horizontalPadding + stride * index,
      index,
    }),
    [horizontalPadding, stride],
  );

  const handleItemPress = useCallback(
    (item: BaseItemDto) => {
      const navigation = getItemNavigation(item, from);
      router.push(navigation as any);
    },
    [from, router],
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleSeeAllPress = useCallback(() => {
    if (onPressSeeAll) {
      onPressSeeAll();
      return;
    }
    if (!parentId) return;
    // Navigate into the library detail (lives in the libraries tab) sorted by most
    // recently added. The `fromSeeAll` flag tells the detail page to (a) collapse
    // the libraries stack so the native tab can't auto-pop it back to the list, and
    // (b) intercept Back to route to the library list so the user can switch
    // libraries. See app/(auth)/(tabs)/(libraries)/[libraryId].tsx.
    router.push({
      pathname: "/[libraryId]",
      params: {
        libraryId: parentId,
        ...recentlyAddedSeeAllParams(collectionType),
        fromSeeAll: "true",
      },
    } as any);
  }, [router, parentId, collectionType, onPressSeeAll]);

  const preferEpisodeImage = settings?.useEpisodeImagesForNextUp;

  // The row's end, where a press past it from a longer row lands: the "See
  // all" card where there is one, else the last card.
  const showSeeAll = !!(onPressSeeAll || parentId) && allItems.length > 0;
  const [lastCard, setLastCard] = useState<ViewInstance | null>(null);
  const [seeAllCard, setSeeAllCard] = useState<ViewInstance | null>(null);

  const renderItem = useCallback(
    ({ item, index }: { item: BaseItemDto; index: number }) => {
      const isFirstItem = isFirstSection && index === 0;

      return (
        <View style={{ marginRight: ITEM_GAP }}>
          <TVPosterCard
            refSetter={index === allItems.length - 1 ? setLastCard : undefined}
            item={item}
            orientation={orientation}
            onPress={handleItemPress}
            onLongPress={showItemActions}
            hasTVPreferredFocus={isFirstItem}
            onFocus={handleItemFocus}
            width={itemWidth}
            calloutFontSize={typography.callout}
            preferEpisodeImage={preferEpisodeImage}
            displayShowName={displayShowName}
          />
        </View>
      );
    },
    [
      orientation,
      isFirstSection,
      itemWidth,
      typography.callout,
      handleItemPress,
      showItemActions,
      handleItemFocus,
      ITEM_GAP,
      preferEpisodeImage,
      displayShowName,
      allItems.length,
    ],
  );

  if (hideIfEmpty === true && allItems.length === 0 && !isLoading) return null;
  if (hideWhileLoading && (isLoading || allItems.length === 0)) return null;
  if (disabled || !title) return null;

  return (
    <View style={{ overflow: "visible" }} {...props}>
      {/* Section Header */}
      <Text
        style={{
          fontSize: typography.heading,
          fontWeight: "700",
          color: "#FFFFFF",
          marginBottom: scaleSize(20),
          marginLeft: horizontalPadding,
          letterSpacing: 0.5,
        }}
      >
        {title}
      </Text>

      {isLoading === false && allItems.length === 0 && (
        <Text
          style={{
            color: "#737373",
            fontSize: typography.callout,
            marginLeft: horizontalPadding,
          }}
        >
          {t("home.no_items")}
        </Text>
      )}

      {isLoading ? (
        <View
          style={{
            flexDirection: "row",
            gap: ITEM_GAP,
            paddingLeft: horizontalPadding,
            paddingRight: horizontalPadding,
            paddingVertical: sizes.gaps.small,
          }}
        >
          {Array.from({ length: visibleCardCount }, (_, i) => (
            <View key={i} style={{ width: itemWidth }}>
              <View
                style={{
                  backgroundColor: "#262626",
                  width: itemWidth,
                  aspectRatio: orientation === "horizontal" ? 16 / 9 : 10 / 15,
                  borderRadius: scaleSize(24),
                }}
              />
              <View
                style={{
                  marginTop: scaleSize(12),
                  paddingHorizontal: scaleSize(4),
                  borderRadius: 6,
                  overflow: "hidden",
                  marginBottom: 4,
                  alignSelf: "flex-start",
                }}
              >
                <Text
                  style={{
                    color: "#262626",
                    backgroundColor: "#262626",
                    borderRadius: 6,
                    fontSize: typography.callout,
                  }}
                  numberOfLines={1}
                >
                  Placeholder text here
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          horizontal
          data={allItems}
          keyExtractor={(item) => item.Id!}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          initialNumToRender={visibleCardCount}
          maxToRenderPerBatch={visibleCardCount}
          getItemLayout={getItemLayout}
          windowSize={3}
          removeClippedSubviews={false}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          style={{ overflow: "visible" }}
          contentContainerStyle={{
            paddingVertical: sizes.gaps.small,
            paddingLeft: horizontalPadding,
            paddingRight: horizontalPadding,
            // Stretched across the row, so the end guide in the footer can
            // take the room after a short row's last card.
            flexGrow: 1,
          }}
          ListFooterComponentStyle={{ flexGrow: 1 }}
          // Below is a work around with the contentInset, same in TVHeroCarousel, if okay on apple remove
          // ListHeaderComponent={
          //   <View style={{ width: horizontalPadding }} />
          // }
          // contentInset={{
          //   left: horizontalPadding,
          //   right: horizontalPadding,
          // }}
          // contentOffset={{ x: -horizontalPadding, y: 0 }}
          // contentContainerStyle={{ paddingVertical: SCALE_PADDING }}
          ListFooterComponent={
            // No fixed width: the footer must size to the "See All" card so the
            // FlatList's scrollable content extends to fully reveal it. A fixed
            // (narrow) width clipped the card at the right edge. Trailing space is
            // provided by contentContainerStyle.paddingRight.
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexGrow: 1,
              }}
            >
              {isFetchingNextPage && (
                <View
                  style={{
                    marginLeft: itemWidth / 2,
                    marginRight: ITEM_GAP,
                    justifyContent: "center",
                    height:
                      orientation === "horizontal"
                        ? scaleSize(191)
                        : scaleSize(315),
                  }}
                >
                  <ActivityIndicator size='small' color='white' />
                </View>
              )}
              {showSeeAll && (
                <TVSeeAllCard
                  onPress={handleSeeAllPress}
                  orientation={orientation}
                  disabled={disabled}
                  typography={typography}
                  posterSizes={posterSizes}
                  refSetter={setSeeAllCard}
                />
              )}
              <TVRowEndFocusGuide
                destination={showSeeAll ? seeAllCard : lastCard}
              />
            </View>
          }
        />
      )}
    </View>
  );
};

export const InfiniteScrollingCollectionList = React.memo(
  InfiniteScrollingCollectionListComponent,
);
