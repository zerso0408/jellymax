import type React from "react";
import { useMemo } from "react";
import { View } from "react-native";
import CompanySlide from "@/components/seerr/discover/CompanySlide";
import { DiscoverHero } from "@/components/seerr/discover/DiscoverHero";
import GenreSlide from "@/components/seerr/discover/GenreSlide";
import MovieTvSlide from "@/components/seerr/discover/MovieTvSlide";
import { MyRequestsSlide } from "@/components/seerr/discover/MyRequestsSlide";
import { SEERR_DISCOVER_ROW_GAP } from "@/constants/Seerr";
import { useSeerr } from "@/hooks/useSeerr";
import { networks, studios } from "@/utils/seerr/data";
import { discoverRows } from "@/utils/seerr/sliders";
import type { DiscoverSlider } from "@/utils/seerr/types";
import { DiscoverSliderType } from "@/utils/seerr/types";

interface Props {
  sliders?: DiscoverSlider[];
  /** The room above the page the hero reaches up into. */
  heroBleedTop?: number;
}

const Discover: React.FC<Props> = ({ sliders, heroBleedTop }) => {
  const { seerrUser } = useSeerr();
  // The rows the TV shows too (discoverRows).
  const sortedSliders = useMemo(
    () => discoverRows(sliders, seerrUser?.permissions ?? 0),
    [sliders, seerrUser],
  );

  if (!sliders) return null;

  return (
    // One gap between rows, as the home screen spaces its own, set as a style:
    // a release build drops the space-y classes.
    <View style={{ gap: SEERR_DISCOVER_ROW_GAP, marginBottom: 32 }}>
      <DiscoverHero bleedTop={heroBleedTop} />
      <MyRequestsSlide />
      {sortedSliders.map((slide) => {
        switch (slide.type) {
          // Home already shows what was added; the person's own requests
          // lead the page instead of everyone's last ones.
          case DiscoverSliderType.RECENTLY_ADDED:
          case DiscoverSliderType.RECENT_REQUESTS:
            return null;
          case DiscoverSliderType.NETWORKS:
            return (
              <CompanySlide key={slide.id} slide={slide} data={networks} />
            );
          case DiscoverSliderType.STUDIOS:
            return <CompanySlide key={slide.id} slide={slide} data={studios} />;
          case DiscoverSliderType.MOVIE_GENRES:
          case DiscoverSliderType.TV_GENRES:
            return <GenreSlide key={slide.id} slide={slide} />;
          case DiscoverSliderType.TRENDING:
          case DiscoverSliderType.POPULAR_MOVIES:
          case DiscoverSliderType.UPCOMING_MOVIES:
          case DiscoverSliderType.POPULAR_TV:
          case DiscoverSliderType.UPCOMING_TV:
            return <MovieTvSlide key={slide.id} slide={slide} />;
          default:
            return null;
        }
      })}
    </View>
  );
};

export default Discover;
