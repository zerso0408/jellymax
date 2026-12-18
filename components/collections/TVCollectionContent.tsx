import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  TVFocusGuideView,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { Text } from "@/components/common/Text";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { TVTitleFilterToolbar } from "@/components/filters/TVTitleFilterToolbar";
import { Loader } from "@/components/Loader";
import { packTVRows } from "@/components/tv/packTVRows";
import { TVGridRetry } from "@/components/tv/TVGridRetry";
import { TVPosterCard } from "@/components/tv/TVPosterCard";
import { TVRowCardsWithEnd } from "@/components/tv/TVRowEndFocusGuide";
import { getTVContentTop, useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import type { TitleFilters } from "@/hooks/useTitleFilters";
import {
  type TVGridPagination,
  useTVGridPaging,
} from "@/hooks/useTVGridPaging";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";

const TV_ITEM_GAP = 16;

const RowSeparator = () => <View style={{ height: 10 }} />;

type TVCollectionContentProps = {
  collection: BaseItemDto | null | undefined;
  flatData: BaseItemDto[];
  resultKey: string;
  pagination: TVGridPagination;
  filters: TitleFilters;
  count?: number | null;
  fetchSuggestions?: () => Promise<BaseItemDto[]>;
  isLoading: boolean;
  loader?: React.ReactElement | null;
};

export function TVCollectionContent({
  collection,
  flatData,
  resultKey,
  pagination,
  filters,
  count,
  fetchSuggestions,
  isLoading,
  loader = null,
}: TVCollectionContentProps) {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const insets = useSafeAreaInsets();
  const sizes = useScaledTVSizes();
  const posterWidth = sizes.posters.poster;
  const sidePadding = sizes.padding.horizontal;
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const router = useRouter();
  const { showItemActions } = useTVItemActionModal();
  const { isFetchNextPageError } = pagination;

  const rows = useMemo(
    () =>
      packTVRows(
        flatData,
        windowWidth - 2 * sidePadding,
        () => posterWidth + TV_ITEM_GAP,
      ),
    [flatData, windowWidth, posterWidth, sidePadding],
  );

  // The page opens on its first poster, once: the list mounts that poster again
  // when it is scrolled back to, and a filter does while its sheet is open.
  const [hasOpened, setHasOpened] = useState(false);
  const preferredId =
    hasOpened || filters.isTouched ? undefined : flatData[0]?.Id;

  const { retry, ...pagingEvents } = useTVGridPaging(
    pagination,
    resultKey,
    flatData.length,
    !isLoading && !!collection,
  );

  const renderTVItem = useCallback(
    (item: BaseItemDto, refSetter?: (node: ViewInstance | null) => void) => {
      const handlePress = () => {
        const navTarget = getItemNavigation(item, "(home)");
        router.push(navTarget as any);
      };

      return (
        <View
          key={item.Id}
          style={{
            marginRight: TV_ITEM_GAP,
            marginBottom: TV_ITEM_GAP,
          }}
        >
          <TVPosterCard
            item={item}
            orientation='vertical'
            onPress={handlePress}
            onLongPress={() => showItemActions(item)}
            width={posterWidth}
            refSetter={refSetter}
            hasTVPreferredFocus={!!item.Id && item.Id === preferredId}
            onFocus={() => setHasOpened(true)}
          />
        </View>
      );
    },
    [router, showItemActions, posterWidth, preferredId],
  );

  if (!collection) return isLoading ? loader : null;

  return (
    <TVFocusGuideView
      trapFocusLeft
      trapFocusRight
      style={{ flex: 1, width: "100%" }}
    >
      <FlatList
        data={rows}
        keyExtractor={(row) => row.items[0].Id!}
        renderItem={({ item: row }) => (
          // A short last row's end guide sends a press from past its end to
          // its last card.
          <TVFocusGuideView
            style={{ width: "100%", flexDirection: "row", overflow: "visible" }}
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
        ListHeaderComponent={
          <TVTitleFilterToolbar
            title={collection.Name ?? ""}
            filters={filters}
            count={count}
            fetchSuggestions={fetchSuggestions}
            preferredFocus={false}
          />
        }
        ListEmptyComponent={
          <View className='flex-1 items-center justify-center'>
            {isLoading ? (
              <Loader />
            ) : (
              <Text
                className='font-bold text-neutral-500'
                style={{ fontSize: typography.body }}
              >
                {t("search.no_results")}
              </Text>
            )}
          </View>
        }
        ListFooterComponent={
          isFetchNextPageError ? <TVGridRetry onRetry={retry} /> : undefined
        }
        removeClippedSubviews={false}
        initialNumToRender={3}
        maxToRenderPerBatch={2}
        windowSize={5}
        // The TV list's unstyled focus wrapper gives a flexed list zero height.
        style={{ height: windowHeight }}
        contentInsetAdjustmentBehavior='never'
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: getTVContentTop(insets.top),
          paddingBottom: insets.bottom + 60,
          paddingHorizontal: sidePadding,
        }}
        {...pagingEvents}
      />
    </TVFocusGuideView>
  );
}
