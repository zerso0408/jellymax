import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { TouchableSeerrRouter } from "@/components/common/SeerrItemRouter";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { SEERR_CARD_BACKDROP_SIZE } from "@/constants/Seerr";
import { Endpoints, useSeerr } from "@/hooks/useSeerr";
import { useSeerrCanRequest } from "@/hooks/useSeerrCanRequest";
import { useSeerrQuickRequest } from "@/hooks/useSeerrQuickRequest";
import type { MovieResult, TvResult } from "@/utils/seerr/types";
import { MediaStatus, MediaType } from "@/utils/seerr/types";

/**
 * The page's lead: today's top trending title, large, with its request at hand. The trending
 * row below starts with it too; here it is the one to look at first.
 */
export const DiscoverHero: React.FC = () => {
  const { t } = useTranslation();
  const { seerrApi, isSeerrMovieOrTvResult, getTitle, getYear, getMediaType } =
    useSeerr();

  const { data: top } = useQuery({
    queryKey: ["seerr", "discover", "hero"],
    queryFn: async () => {
      const page = await seerrApi?.discover(Endpoints.DISCOVER_TRENDING, {
        page: 1,
      });
      // The first one with a picture to draw.
      return (
        (page?.results.find(
          (result) =>
            isSeerrMovieOrTvResult(result) &&
            !!(result as MovieResult | TvResult).backdropPath,
        ) as MovieResult | TvResult | undefined) ?? null
      );
    },
    enabled: !!seerrApi,
  });

  const [canRequest] = useSeerrCanRequest(top ?? undefined);
  const quickRequest = useSeerrQuickRequest();
  const title = getTitle(top ?? undefined) ?? "";
  const year = getYear(top ?? undefined);
  const mediaType = getMediaType(top ?? undefined);
  const backdropSrc = useMemo(
    () => seerrApi?.imageProxy(top?.backdropPath, SEERR_CARD_BACKDROP_SIZE),
    [seerrApi, top],
  );
  const posterSrc =
    seerrApi?.imageProxy(top?.posterPath, "w300_and_h450_face") ?? "";

  if (!top) return null;
  const status = top.mediaInfo?.status;
  const available = status === MediaStatus.AVAILABLE;
  // Asked for, or on its way: said instead of a button that would do nothing.
  const requested =
    status === MediaStatus.PENDING ||
    status === MediaStatus.PROCESSING ||
    status === MediaStatus.PARTIALLY_AVAILABLE;

  return (
    <View className='px-4' testID='discover-hero'>
      <TouchableSeerrRouter
        result={top}
        mediaTitle={title}
        releaseYear={year}
        canRequest={canRequest}
        posterSrc={posterSrc}
        mediaType={mediaType}
      >
        <View className='rounded-2xl overflow-hidden bg-neutral-900'>
          <Image
            source={{ uri: backdropSrc }}
            contentFit='cover'
            cachePolicy='memory-disk'
            style={{ width: "100%", aspectRatio: 16 / 9 }}
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.85)"]}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
            pointerEvents='none'
          >
            <View className='p-4 pt-16'>
              <Text className='text-xs font-semibold uppercase tracking-wider text-neutral-300'>
                {t("search.trending_now")}
              </Text>
              <Text className='text-2xl font-bold mt-1' numberOfLines={1}>
                {title}
              </Text>
              <View className='flex flex-row items-center justify-between mt-1'>
                <Text className='text-neutral-300 text-sm'>
                  {[
                    year,
                    mediaType === MediaType.TV
                      ? t("search.type_series")
                      : t("search.type_movie"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                {available ? (
                  <View
                    className='rounded-full px-3 py-1'
                    style={{ backgroundColor: Colors.watched }}
                  >
                    <Text className='text-xs font-semibold text-black'>
                      {t("seerr.request_status.available")}
                    </Text>
                  </View>
                ) : canRequest ? (
                  <TouchableOpacity
                    testID='discover-hero-request'
                    accessibilityRole='button'
                    onPress={() =>
                      quickRequest.request({
                        item: top,
                        title,
                        year,
                        posterSrc,
                        mediaType,
                        canRequest,
                      })
                    }
                    className='rounded-full px-4 py-1.5'
                    style={{ backgroundColor: Colors.primary }}
                  >
                    <Text className='text-sm font-semibold'>
                      {t("seerr.request_button")}
                    </Text>
                  </TouchableOpacity>
                ) : requested ? (
                  <View className='rounded-full px-3 py-1 bg-neutral-800'>
                    <Text className='text-xs font-semibold'>
                      {t("seerr.request_status.requested")}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </LinearGradient>
        </View>
      </TouchableSeerrRouter>
    </View>
  );
};
