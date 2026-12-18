import { useSegments } from "expo-router";
import type React from "react";
import { useCallback } from "react";
import { View, type ViewProps } from "react-native";
import { GenreTile } from "@/components/common/GenreTile";
import Slide, { type SlideProps } from "@/components/seerr/discover/Slide";
import {
  type GenreTileItem,
  useAllTitlesGenre,
} from "@/hooks/useAllTitlesGenre";
import useRouter from "@/hooks/useAppRouter";
import { useSeerr } from "@/hooks/useSeerr";
import { useSeerrCardWidths } from "@/hooks/useSeerrCardWidths";
import { useSeerrGenreSliders } from "@/hooks/useSeerrDiscoverData";
import { genreColorMap } from "@/utils/seerr/data";

const GenreSlide: React.FC<SlideProps & ViewProps> = ({ slide, ...props }) => {
  const segments = useSegments();
  const { seerrApi } = useSeerr();
  const { genreWidth } = useSeerrCardWidths();
  const router = useRouter();
  const from = (segments as string[])[2] || "(home)";

  const navigate = useCallback(
    (genre: GenreTileItem) =>
      router.push({
        pathname: `/(auth)/(tabs)/${from}/seerr/genre/${genre.id}` as any,
        params: { type: slide.type, name: genre.name },
      }),
    [slide],
  );

  const { data: genres } = useSeerrGenreSliders(slide);
  const allTitles = useAllTitlesGenre(slide.type, genres);
  const data = genres?.length ? [allTitles, ...genres] : undefined;

  return (
    // No genres, no row, as on the TV: a heading over nothing reads as broken.
    !!data?.length && (
      <Slide
        {...props}
        slide={slide}
        data={data}
        keyExtractor={(item) => item.id.toString()}
        renderItem={(item, _index) => (
          <View className='mr-2'>
            <GenreTile
              title={item.name}
              width={genreWidth}
              onPress={() => navigate(item)}
              imageUrl={seerrApi?.imageProxy(
                item.backdrops?.[0],
                `w780_filter(duotone,${
                  genreColorMap[Number(item.id)] ?? genreColorMap[0]
                })`,
              )}
            />
          </View>
        )}
      />
    )
  );
};

export default GenreSlide;
