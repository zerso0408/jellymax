import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useMemo } from "react";
import { View, type ViewProps } from "react-native";
import { useSeerr } from "@/hooks/useSeerr";
import type {
  MovieDetails,
  MovieResult,
  TvDetails,
  TvResult,
} from "@/utils/seerr/types";
import { MediaType } from "@/utils/seerr/types";
import { AwardsBadge } from "./AwardsBadge";
import { Badge } from "./Badge";
import { PlainRating } from "./PlainRating";

interface Props extends ViewProps {
  item?: BaseItemDto | null;
  /** The file's resolution, dynamic range and sound, after the ratings. */
  formats?: string[];
  /** Plain text with small icons instead of badges: an item page's line. */
  plain?: boolean;
  /** Leaves the age rating out, where the page shows it already. */
  hideOfficialRating?: boolean;
}

export const Ratings: React.FC<Props> = ({
  item,
  formats,
  plain,
  hideOfficialRating,
  className,
  ...props
}) => {
  if (!item) return null;
  if (plain)
    return (
      <View
        {...props}
        className={`flex flex-row flex-wrap items-center ${className ?? ""}`}
        style={[{ columnGap: 12, rowGap: 4 }, props.style]}
      >
        {item.OfficialRating && !hideOfficialRating && (
          <PlainRating text={item.OfficialRating} />
        )}
        {item.CommunityRating && (
          <PlainRating
            text={item.CommunityRating.toFixed(1)}
            icon={<Ionicons name='star' size={13} color='gold' />}
          />
        )}
        {item.CriticRating && (
          <PlainRating
            text={`${item.CriticRating}%`}
            icon={
              <Image
                source={
                  item.CriticRating < 60
                    ? require("@/assets/images/rt_rotten.svg")
                    : require("@/assets/images/rt_fresh.svg")
                }
                style={{ width: 13, height: 13 }}
              />
            }
          />
        )}
        {formats?.map((format) => (
          <PlainRating key={format} text={format} />
        ))}
        <AwardsBadge item={item} plain />
      </View>
    );
  return (
    // The caller's className is appended, not spread over the top: spreading
    // props last replaces this one outright, which cost the row its layout and
    // let the badges ride up over whatever sat above them.
    <View
      {...props}
      className={`flex flex-row flex-wrap items-center mt-2 gap-2 ${className ?? ""}`}
    >
      {item.OfficialRating && (
        <Badge text={item.OfficialRating} variant='gray' />
      )}
      {item.CommunityRating && (
        <Badge
          text={item.CommunityRating.toFixed(1)}
          variant='gray'
          iconLeft={<Ionicons name='star' size={14} color='gold' />}
        />
      )}
      {item.CriticRating && (
        <Badge
          text={item.CriticRating}
          variant='gray'
          iconLeft={
            <Image
              source={
                item.CriticRating < 60
                  ? require("@/assets/images/rt_rotten.svg")
                  : require("@/assets/images/rt_fresh.svg")
              }
              style={{
                width: 14,
                height: 14,
              }}
            />
          }
        />
      )}
      {formats?.map((format) => (
        <Badge key={format} text={format} variant='gray' />
      ))}
      <AwardsBadge item={item} />
    </View>
  );
};

export const SeerrRatings: React.FC<{
  result: MovieResult | TvResult | TvDetails | MovieDetails;
  /** Text and icon alone, as beside the year on a large window's page. */
  plain?: boolean;
}> = ({ result, plain = false }) => {
  const { seerrApi, getMediaType } = useSeerr();

  const mediaType = useMemo(() => getMediaType(result), [result]);

  const { data, isLoading } = useQuery({
    queryKey: ["seerr", result.id, mediaType, "ratings"],
    queryFn: async () => {
      return mediaType === MediaType.MOVIE
        ? seerrApi?.movieRatings(result.id)
        : seerrApi?.tvRatings(result.id);
    },
    staleTime: (5).minutesToMilliseconds(),
    retry: false,
    enabled: !!seerrApi,
  });

  const iconSize = plain ? 13 : 14;
  const icon = (source: number, contain = false) => (
    <Image
      className={plain ? undefined : "mr-1"}
      source={source}
      // The TMDB logo is wider than tall: cover, the default, cut it.
      contentFit={contain ? "contain" : undefined}
      style={{ width: iconSize, height: iconSize }}
    />
  );
  const ratings: { key: string; text: string; icon: React.ReactNode }[] = [];
  if (data?.criticsRating && data?.criticsScore)
    ratings.push({
      key: "critics",
      text: `${data.criticsScore}%`,
      icon: icon(
        data.criticsRating === "Rotten"
          ? require("@/assets/images/rt_rotten.svg")
          : require("@/assets/images/rt_fresh.svg"),
      ),
    });
  if (data?.audienceRating && data?.audienceScore)
    ratings.push({
      key: "audience",
      text: `${data.audienceScore}%`,
      icon: icon(
        data.audienceRating === "Spilled"
          ? require("@/assets/images/rt_aud_rotten.svg")
          : require("@/assets/images/rt_aud_fresh.svg"),
      ),
    });
  if (result.voteCount && result.voteAverage !== undefined)
    ratings.push({
      key: "tmdb",
      text: `${Math.round(result.voteAverage * 10)}%`,
      icon: icon(require("@/assets/images/tmdb_logo.svg"), true),
    });

  if (!isLoading && ratings.length === 0) return null;
  if (plain)
    return (
      <View
        className='flex flex-row flex-wrap items-center'
        style={{ columnGap: 12, rowGap: 4 }}
      >
        {ratings.map((rating) => (
          <PlainRating key={rating.key} text={rating.text} icon={rating.icon} />
        ))}
      </View>
    );
  return (
    <View className='flex flex-row flex-wrap space-x-1'>
      {ratings.map((rating) => (
        <Badge
          key={rating.key}
          text={rating.text}
          variant='gray'
          iconLeft={rating.icon}
        />
      ))}
    </View>
  );
};
