import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Platform } from "react-native";
import { Text } from "@/components/common/Text";
import { TitleFilterHeader } from "@/components/filters/TitleFilterHeader";
import SeerrPoster from "@/components/posters/SeerrPoster";
import { textShadowStyle } from "@/components/seerr/discover/GenericSlideCard";
import ParallaxSlideShow from "@/components/seerr/ParallaxSlideShow";
import { TVSeerrTitlesPage } from "@/components/seerr/tv/TVSeerrTitlesPage";
import { SEERR_ALL_TITLES_ID, SEERR_BACKDROP_SIZE } from "@/constants/Seerr";
import { useSeerr } from "@/hooks/useSeerr";
import {
  type SeerrTitlesSource,
  useSeerrDiscoverTitles,
} from "@/hooks/useSeerrDiscoverTitles";
import { useSeerrTitleFilters } from "@/hooks/useSeerrTitleFilters";
import { DiscoverSliderType } from "@/utils/seerr/types";

const sourceOf = (id: string, type: DiscoverSliderType): SeerrTitlesSource => ({
  kind: id === SEERR_ALL_TITLES_ID ? "all" : "genre",
  type,
  id,
});

export default function SeerrGenrePage() {
  const local = useLocalSearchParams();
  const { genreId, name, type } = local as unknown as {
    genreId: string;
    name: string;
    type: DiscoverSliderType;
  };
  // The phone's page scrolls posters no remote can reach.
  if (Platform.isTV)
    return <TVSeerrTitlesPage source={sourceOf(genreId, type)} title={name} />;
  return <MobileGenrePage />;
}

function MobileGenrePage() {
  const local = useLocalSearchParams();
  const { seerrApi } = useSeerr();

  const { genreId, name, type } = local as unknown as {
    genreId: string;
    name: string;
    type: DiscoverSliderType;
  };

  const source = sourceOf(genreId, type);
  const { filters, params } = useSeerrTitleFilters(source);
  const {
    titles: flatData,
    loadMore,
    isLoading,
  } = useSeerrDiscoverTitles(source, params);

  const backdrops = useMemo(
    () =>
      seerrApi
        ? flatData.map((r) =>
            seerrApi.imageProxy(r.backdropPath, SEERR_BACKDROP_SIZE),
          )
        : [],
    [seerrApi, flatData],
  );

  return (
    <ParallaxSlideShow
      data={flatData}
      images={backdrops}
      listHeader=''
      keyExtractor={(item) => item.id.toString()}
      onEndReached={loadMore}
      isLoading={isLoading}
      toolbar={<TitleFilterHeader id={genreId} filters={filters} />}
      logo={
        <Text
          className='text-4xl font-bold text-center bottom-1'
          style={{
            ...textShadowStyle.shadow,
            shadowRadius: 10,
          }}
        >
          {name}
        </Text>
      }
      renderItem={(item, _index, width) => (
        <SeerrPoster item={item} width={width} />
      )}
    />
  );
}
