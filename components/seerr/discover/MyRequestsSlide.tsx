import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { TouchableSeerrRouter } from "@/components/common/SeerrItemRouter";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { SeerrBadgeColors } from "@/constants/Colors";
import { SEERR_MY_REQUESTS_LIMIT } from "@/constants/Seerr";
import { POSTER_ASPECT_RATIO } from "@/constants/Values";
import { useSeerr } from "@/hooks/useSeerr";
import { useSeerrCardWidths } from "@/hooks/useSeerrCardWidths";
import { useSeerrRequestCard } from "@/hooks/useSeerrRequestCard";
import type { MediaRequest } from "@/utils/seerr/types";

/** One request: its poster, its title and where it stands, in the badge's colour. */
const MyRequestCard: React.FC<{ request: MediaRequest; width: number }> = ({
  request,
  width,
}) => {
  const {
    details,
    mediaType,
    canRequest,
    badge,
    badgeText,
    title,
    year,
    posterSrc,
  } = useSeerrRequestCard(request);
  return (
    <TouchableSeerrRouter
      result={details}
      mediaTitle={title}
      releaseYear={year}
      canRequest={canRequest}
      posterSrc={posterSrc}
      mediaType={mediaType}
    >
      <View className='mr-2' style={{ width }}>
        <View
          testID='my-request-poster'
          className='w-full rounded-lg overflow-hidden bg-neutral-900'
          // As a style: the browser build drops the ratio's class, and the
          // poster had no height.
          style={{ aspectRatio: POSTER_ASPECT_RATIO }}
        >
          {posterSrc ? (
            <Image
              source={{ uri: posterSrc }}
              contentFit='cover'
              cachePolicy='memory-disk'
              style={{ width: "100%", height: "100%" }}
            />
          ) : null}
        </View>
        <Text className='mt-2' numberOfLines={1}>
          {title || ""}
        </Text>
        {badge ? (
          <Text
            className='text-xs font-semibold'
            numberOfLines={1}
            style={{ color: SeerrBadgeColors[badge.tone].border }}
          >
            {badge.progress === undefined
              ? badgeText[badge.label]
              : `${badgeText[badge.label]} ${badge.progress}%`}
          </Text>
        ) : null}
      </View>
    </TouchableSeerrRouter>
  );
};

/**
 * The person's own requests and where they stand, first on the page: what they asked for is
 * what they come back to check. Someone who may see everyone's gets only theirs here too.
 */
export const MyRequestsSlide: React.FC = () => {
  const { t } = useTranslation();
  const { seerrApi, seerrUser } = useSeerr();
  const { posterWidth } = useSeerrCardWidths();
  const userId = seerrUser?.id;

  const { data: requests } = useQuery({
    queryKey: ["seerr", "my_requests", userId],
    queryFn: async () => {
      const page = await seerrApi?.requests({
        filter: "all",
        take: SEERR_MY_REQUESTS_LIMIT,
        sort: "added",
        skip: 0,
        requestedBy: userId,
      });
      // Seerr filters by the id; anything else that comes back is not theirs.
      return (page?.results ?? []).filter(
        (request) => request.requestedBy?.id === userId,
      );
    },
    enabled: !!seerrApi && userId != null,
    refetchOnMount: true,
    staleTime: 0,
  });

  if (!requests?.length) return null;

  return (
    <View testID='my-requests'>
      <Text className='font-bold text-lg mb-2 px-4'>
        {t("search.my_requests")}
      </Text>
      <FlashList
        horizontal
        contentContainerStyle={{ paddingHorizontal: 16 }}
        showsHorizontalScrollIndicator={false}
        data={requests}
        keyExtractor={(request) => request.id.toString()}
        renderItem={({ item }) => (
          <MyRequestCard request={item} width={posterWidth} />
        )}
      />
    </View>
  );
};
