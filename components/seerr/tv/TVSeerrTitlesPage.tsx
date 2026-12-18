import type React from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVTitleFilterToolbar } from "@/components/filters/TVTitleFilterToolbar";
import { Loader } from "@/components/Loader";
import { TVPageScrollView } from "@/components/tv/TVPageScrollView";
import { TVSeerrPosterCard } from "@/components/tv/TVSeerrPosterCard";
import { SEERR_TV_ROW_CARD_GAP } from "@/constants/Seerr";
import {
  getTVContentTop,
  TV_GRID_LOAD_MORE_DISTANCE,
  useScaledTVSizes,
} from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  type SeerrTitlesSource,
  useSeerrDiscoverTitles,
} from "@/hooks/useSeerrDiscoverTitles";
import { useSeerrTitleFilters } from "@/hooks/useSeerrTitleFilters";
import { scaleSize } from "@/utils/scaleSize";

/**
 * A genre's, a network's or a studio's titles on the TV, the phone's page
 * (ParallaxSlideShow) laid out for the remote: its name or logo, then its
 * posters in a grid that grows as it is scrolled.
 */
export const TVSeerrTitlesPage: React.FC<{
  source: SeerrTitlesSource;
  /** The name, where no logo stands for it. */
  title?: string;
  heading?: React.ReactNode;
}> = ({ source, title, heading }) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const sizes = useScaledTVSizes();
  const typography = useScaledTVTypography();
  const router = useRouter();
  const { filters, params, isTouched } = useSeerrTitleFilters(source);
  const { titles, loadMore, isLoading } = useSeerrDiscoverTitles(
    source,
    params,
  );

  // Once filtered or sorted, the grid mounts again while the sheet is open,
  // and its first poster must not take the focus out of it.
  const [wasFiltered, setWasFiltered] = useState(false);
  if (isTouched && !wasFiltered) setWasFiltered(true);

  return (
    <TVPageScrollView
      contentContainerStyle={{
        paddingTop: getTVContentTop(insets.top),
        paddingBottom: insets.bottom + 60,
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
      {heading}
      <TVTitleFilterToolbar
        title={title}
        filters={filters}
        preferredFocus={false}
      />
      {isLoading ? (
        <Loader />
      ) : titles.length === 0 ? (
        <Text
          style={{
            fontSize: typography.body,
            color: "#737373",
            textAlign: "center",
          }}
        >
          {t("library.no_results")}
        </Text>
      ) : (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: scaleSize(SEERR_TV_ROW_CARD_GAP),
          }}
        >
          {titles.map((item, index) => (
            <TVSeerrPosterCard
              key={item.id}
              item={item}
              hasTVPreferredFocus={index === 0 && !wasFiltered}
              onPress={() =>
                router.push({
                  pathname: "/(auth)/(tabs)/(search)/seerr/page",
                  params: { id: String(item.id), mediaType: item.mediaType },
                })
              }
            />
          ))}
        </View>
      )}
    </TVPageScrollView>
  );
};
