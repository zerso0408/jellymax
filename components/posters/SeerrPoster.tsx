import { useMemo } from "react";
import { View, type ViewProps } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { TouchableSeerrRouter } from "@/components/common/SeerrItemRouter";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { SeerrPosterBadgeView } from "@/components/seerr/SeerrPosterBadgeView";
import { SEERR_BACKDROP_SIZE } from "@/constants/Seerr";
import { useSeerr } from "@/hooks/useSeerr";
import { useSeerrCanRequest } from "@/hooks/useSeerrCanRequest";
import { useSeerrQuickRequest } from "@/hooks/useSeerrQuickRequest";
import type {
  MovieDetails,
  MovieResult,
  PersonCreditCast,
  TvDetails,
  TvResult,
} from "@/utils/seerr/types";

interface Props extends ViewProps {
  item?: MovieResult | TvResult | MovieDetails | TvDetails | PersonCreditCast;
  horizontal?: boolean;
  /** The upright poster's width; a phone row's own when left out. */
  width?: number;
  /** A menu of the page's own, such as the watchlist's. */
  onLongPress?: () => void;
}

const SeerrPoster: React.FC<Props> = ({
  item,
  horizontal,
  width,
  onLongPress,
}) => {
  const { seerrApi, getTitle, getYear, getMediaType } = useSeerr();
  const loadingOpacity = useSharedValue(1);
  const imageOpacity = useSharedValue(0);

  const imageAnimatedStyle = useAnimatedStyle(() => ({
    opacity: imageOpacity.value,
  }));

  const handleImageLoad = () => {
    loadingOpacity.value = withTiming(0, { duration: 200 });
    imageOpacity.value = withTiming(1, { duration: 300 });
  };

  const backdropSrc = useMemo(
    () => seerrApi?.imageProxy(item?.backdropPath, SEERR_BACKDROP_SIZE),
    [item, seerrApi, horizontal],
  );

  const posterSrc = useMemo(
    () => seerrApi?.imageProxy(item?.posterPath, "w300_and_h450_face"),
    [item, seerrApi, horizontal],
  );

  const title = useMemo(() => getTitle(item), [item]);
  const releaseYear = useMemo(() => getYear(item), [item]);
  const mediaType = useMemo(() => getMediaType(item), [item]);

  const size = useMemo(() => (horizontal ? "h-28" : "w-28"), [horizontal]);
  const ratio = useMemo(() => (horizontal ? "15/10" : "10/15"), [horizontal]);

  const [canRequest] = useSeerrCanRequest(item);
  const quickRequest = useSeerrQuickRequest();

  return (
    <TouchableSeerrRouter
      result={item}
      mediaTitle={title}
      releaseYear={releaseYear}
      canRequest={canRequest}
      posterSrc={posterSrc!}
      mediaType={mediaType}
      // A page's own menu wins; elsewhere a long press requests without the page.
      onLongPress={
        onLongPress ??
        (item
          ? () =>
              quickRequest.showMenu({
                item,
                title: title ?? "",
                year: releaseYear,
                posterSrc: posterSrc ?? "",
                mediaType,
                canRequest,
              })
          : undefined)
      }
    >
      <View className={"flex flex-col mr-2 h-auto"}>
        <View
          className={`relative rounded-lg overflow-hidden border border-neutral-900 ${size} aspect-[${ratio}]`}
          style={width ? { width } : undefined}
        >
          <Animated.View style={imageAnimatedStyle}>
            <Image
              className='w-full'
              key={item?.id}
              id={item?.id.toString()}
              source={{ uri: horizontal ? backdropSrc : posterSrc }}
              cachePolicy={"memory-disk"}
              contentFit='cover'
              style={{
                aspectRatio: ratio,
                [horizontal ? "height" : "width"]: "100%",
              }}
              onLoad={handleImageLoad}
            />
          </Animated.View>
          {/* One quiet mark, as the library's posters have: whether it is
              a movie or a series, and that it can be requested, the row and
              a long press say. */}
          <SeerrPosterBadgeView status={item?.mediaInfo?.status} />
        </View>
      </View>
      <View
        className={`mt-2 flex flex-col ${horizontal ? "w-44" : "w-28"}`}
        style={width ? { width } : undefined}
      >
        {/* One line: a row takes the height of its tallest poster, so a
            single long title left an empty line under every other one. */}
        <Text numberOfLines={1}>{title || ""}</Text>
        <Text className='text-xs opacity-50 align-bottom'>
          {releaseYear || ""}
        </Text>
      </View>
    </TouchableSeerrRouter>
  );
};

export default SeerrPoster;
