import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { TVTitleFilterToolbar } from "@/components/filters/TVTitleFilterToolbar";
import { Loader } from "@/components/Loader";
import { TVPageScrollView } from "@/components/tv/TVPageScrollView";
import { TVPosterCard } from "@/components/tv/TVPosterCard";
import {
  getTVContentTop,
  TV_GRID_LOAD_MORE_DISTANCE,
  useScaledTVSizes,
} from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useStudioItems } from "@/hooks/useStudioItems";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { scaleSize } from "@/utils/scaleSize";

const BOTTOM_PADDING = 60;

/**
 * A studio's or a genre's movies and series on the TV: its name with the sort
 * and the filters, then the posters in a grid that grows as it is scrolled.
 * The grid wraps in a ScrollView rather than a FlatList with columns, which
 * sizes its cells unevenly.
 */
export const TVStudioPage: React.FC<{
  studioId: string;
  by?: "studio" | "genre";
}> = ({ studioId, by }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const sizes = useScaledTVSizes();
  const typography = useScaledTVTypography();
  const router = useRouter();
  const { showItemActions } = useTVItemActionModal();
  const {
    studio,
    items,
    count,
    isLoading,
    loadMore,
    filters,
    fetchSuggestions,
  } = useStudioItems(studioId, by);

  // Stays set after a reset, which happens inside the sheet too.
  const [wasFiltered, setWasFiltered] = useState(false);
  if (filters.isTouched && !wasFiltered) setWasFiltered(true);

  // The next page is asked for as the grid is scrolled, and a page that does
  // not fill the screen cannot be: at the smallest poster size one page of
  // posters fits on it. So a grid that is not taller than the screen asks by
  // itself, a page at a time, until it is or there is nothing left.
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  useEffect(() => {
    if (viewportHeight > 0 && contentHeight > 0) {
      if (contentHeight <= viewportHeight) loadMore();
    }
  }, [viewportHeight, contentHeight, loadMore]);

  return (
    <TVPageScrollView
      testID='studio-grid'
      onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
      onContentSizeChange={(_width, height) => setContentHeight(height)}
      contentContainerStyle={{
        paddingTop: getTVContentTop(insets.top),
        paddingBottom: insets.bottom + BOTTOM_PADDING,
        paddingHorizontal: sizes.padding.horizontal,
      }}
      scrollEventThrottle={64}
      onScroll={({
        nativeEvent: { layoutMeasurement, contentOffset, contentSize },
      }) => {
        if (
          layoutMeasurement.height + contentOffset.y >=
          contentSize.height - scaleSize(TV_GRID_LOAD_MORE_DISTANCE)
        )
          loadMore();
      }}
    >
      <TVTitleFilterToolbar
        title={studio?.Name ?? ""}
        filters={filters}
        count={count}
        fetchSuggestions={fetchSuggestions}
        preferredFocus={false}
      />
      {isLoading ? (
        <Loader />
      ) : items.length === 0 ? (
        <Text
          style={{
            fontSize: typography.body,
            color: "#737373",
            textAlign: "center",
          }}
        >
          {t("search.no_results")}
        </Text>
      ) : (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: sizes.gaps.item,
          }}
        >
          {items.map((item, index) => (
            <TVPosterCard
              key={item.Id}
              item={item}
              orientation='vertical'
              // The page opens on its first poster. Once filtered or sorted
              // the grid mounts again while the sheet is open, and must not
              // take the focus out of it.
              hasTVPreferredFocus={index === 0 && !wasFiltered}
              onPress={() =>
                router.push(getItemNavigation(item, "(search)") as any)
              }
              onLongPress={() => showItemActions(item)}
              width={sizes.posters.poster}
            />
          ))}
        </View>
      )}
    </TVPageScrollView>
  );
};
