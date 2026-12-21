import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { TouchableItemRouter } from "@/components/common/TouchableItemRouter";
import {
  airWeekday,
  daysUntil,
  type NextEpisode,
} from "@/hooks/useContinuingSeries";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";

const THUMB_WIDTH = 120;
const THUMB_HEIGHT = 68;

interface Props {
  series: BaseItemDto[];
  next: Map<string, NextEpisode>;
}

/**
 * The series still airing that the user watches, a row each: the next
 * episode and when it airs where TMDB knows it (through Seerr), else the day
 * the series usually airs on.
 */
export const ContinuingSeriesList: React.FC<Props> = ({ series, next }) => {
  const { t } = useTranslation();
  const scheduled = series.filter((item) => item.Id && next.has(item.Id));
  const unscheduled = series.filter((item) => !item.Id || !next.has(item.Id));
  return (
    <View className='px-4'>
      {scheduled.length > 0 ? (
        <Section title={t("upcoming.next_episodes")}>
          {scheduled.map((item) => (
            <SeriesRow key={item.Id} item={item} next={next.get(item.Id!)} />
          ))}
        </Section>
      ) : null}
      {unscheduled.length > 0 ? (
        <Section
          title={
            scheduled.length > 0
              ? t("upcoming.no_date")
              : t("upcoming.watching")
          }
        >
          {unscheduled.map((item) => (
            <SeriesRow key={item.Id} item={item} />
          ))}
        </Section>
      ) : null}
    </View>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <View className='mb-6'>
    <Text className='text-xl font-bold mb-3'>{title}</Text>
    <View className='rounded-2xl bg-neutral-900 overflow-hidden'>
      {children}
    </View>
  </View>
);

const SeriesRow: React.FC<{ item: BaseItemDto; next?: NextEpisode }> = ({
  item,
  next,
}) => {
  const { t, i18n } = useTranslation();
  const api = useAtomValue(apiAtom);
  const imageUrl =
    getItemImageUrl(api, item, "thumb", { width: THUMB_WIDTH * 2 }) ??
    getItemImageUrl(api, item, "backdrop", { width: THUMB_WIDTH * 2 });
  const weekday = airWeekday(item.AirDays, i18n.language);
  const episode = next
    ? [
        t("upcoming.episode_code", {
          season: next.season,
          episode: next.episode,
        }),
        next.name,
      ]
        .filter(Boolean)
        .join(" · ")
    : weekday
      ? t("upcoming.airs_weekly", {
          day: weekday,
          dayLower: weekday.toLocaleLowerCase(i18n.language),
        })
      : t("upcoming.no_date_known");
  const airsIn = (days: number) =>
    days <= 0
      ? t("upcoming.today")
      : days === 1
        ? t("upcoming.tomorrow")
        : t("upcoming.in_days", { count: days });
  const date = next
    ? new Date(next.airDate).toLocaleDateString(i18n.language, {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : null;

  return (
    <TouchableItemRouter item={item}>
      <View className='flex-row items-center p-3 border-b border-neutral-800'>
        <View
          style={{
            width: THUMB_WIDTH,
            height: THUMB_HEIGHT,
            borderRadius: 10,
            overflow: "hidden",
            backgroundColor: "#262626",
          }}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit='cover'
            />
          ) : null}
        </View>
        <View className='flex-1 ml-3'>
          <Text className='font-semibold text-base' numberOfLines={1}>
            {item.Name}
          </Text>
          <Text className='text-neutral-400 text-sm mt-0.5' numberOfLines={1}>
            {episode}
          </Text>
          {next ? (
            <Text className='text-accent-400 text-sm font-semibold mt-1'>
              {airsIn(daysUntil(next.airDate, new Date()))}
              <Text className='text-neutral-500 text-sm font-normal'>
                {`  ${date}`}
              </Text>
            </Text>
          ) : null}
        </View>
      </View>
    </TouchableItemRouter>
  );
};
