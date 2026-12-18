import { useWindowDimensions, View } from "react-native";
import { HomeHeroWide } from "@/components/home/HomeHeroWide";
import { DiscoverHeroAction } from "@/components/seerr/discover/DiscoverHeroAction";
import {
  SEERR_HERO_HEIGHT_RATIO,
  SEERR_HERO_MAX_HEIGHT_SHARE,
  SEERR_HERO_MIN_HEIGHT,
} from "@/constants/Seerr";
import { useDiscoverHeroTitles } from "@/hooks/useDiscoverHeroTitles";
import { useSeerrQuickRequest } from "@/hooks/useSeerrQuickRequest";

const NO_FILTERS: never[] = [];
const noFilter = () => {};

/**
 * Discover's lead on phones and tablets: today's trending titles turning as
 * the home's hero does, each with what it is about and its request at hand.
 * One title at 16:9 filled a landscape iPad and hid the rows below.
 */
export const DiscoverHero: React.FC<{ bleedTop?: number }> = ({
  bleedTop = 0,
}) => {
  const { width, height } = useWindowDimensions();
  const { titles, items, isLoading } = useDiscoverHeroTitles();
  const quickRequest = useSeerrQuickRequest();

  // Its place is kept while it loads, or the rows would jump down.
  if (!isLoading && items.length === 0) return <View style={{ height: 8 }} />;

  return (
    <View testID='discover-hero'>
      <HomeHeroWide
        items={items}
        filterSections={NO_FILTERS}
        filterLabel=''
        onFilterToggle={noFilter}
        onItemPress={(id) => {
          const title = titles.get(id);
          if (title) quickRequest.openPage(title);
        }}
        bleedTop={bleedTop}
        slideHeight={Math.round(
          Math.max(
            SEERR_HERO_MIN_HEIGHT,
            Math.min(
              width * SEERR_HERO_HEIGHT_RATIO,
              height * SEERR_HERO_MAX_HEIGHT_SHARE,
            ),
          ),
        )}
        renderAction={(id) => {
          const title = titles.get(id);
          return title ? <DiscoverHeroAction title={title} /> : null;
        }}
      />
    </View>
  );
};
