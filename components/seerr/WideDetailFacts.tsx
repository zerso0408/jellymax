import uniqBy from "lodash/uniqBy";
import type React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { ReleaseIcon, releasesIn } from "@/components/seerr/DetailFacts";
import { SEERR_WIDE_FACT_LABEL_WIDTH } from "@/constants/Seerr";
import { useSeerr } from "@/hooks/useSeerr";
import { ANIME_KEYWORD_ID } from "@/utils/seerr/data";
import { formatSeerrDate } from "@/utils/seerr/dates";
import type { MovieDetails, TvDetails } from "@/utils/seerr/types";

/** A language's or a country's name in the app's language, or what Seerr calls it. */
const nameIn = (
  language: string,
  type: "language" | "region",
  code: string | undefined,
  fallback: string | undefined,
) => {
  try {
    return (
      (code && new Intl.DisplayNames([language], { type }).of(code)) || fallback
    );
  } catch {
    return fallback;
  }
};

const Line: React.FC<React.PropsWithChildren<{ label: string }>> = ({
  label,
  children,
}) =>
  children ? (
    <View style={{ flexDirection: "row", marginBottom: 4 }}>
      <Text
        className='text-neutral-400 mr-2'
        style={{ width: SEERR_WIDE_FACT_LABEL_WIDTH }}
      >
        {label}
      </Text>
      {typeof children === "string" ? (
        <Text className='flex-1'>{children}</Text>
      ) : (
        children
      )}
    </View>
  ) : null;

/**
 * A title's facts in a wide browser or desktop window: lines of a label and
 * its value close to each other, as on a film's page, and in the app's
 * language. The phone's table put the two at the window's opposite edges.
 */
export const WideDetailFacts: React.FC<{
  details?: MovieDetails | TvDetails;
}> = ({ details }) => {
  const { t, i18n } = useTranslation();
  const { seerrRegion: region } = useSeerr();
  if (!details) return null;

  const language = i18n.language;
  const movie = details as MovieDetails;
  const series = details as TvDetails;
  const date = (value: string | null | undefined) =>
    formatSeerrDate(value, language);
  // TMDB says 0 for an amount it does not know.
  const amount = (value: number | null | undefined) =>
    value
      ? value.toLocaleString(language, {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        })
      : undefined;
  const list = (names: (string | undefined)[] | undefined) =>
    [...new Set(names?.filter(Boolean))].join(", ");

  const releases = releasesIn(details, region);
  const nextAirDate = series.nextEpisodeToAir?.airDate;

  return (
    <View>
      <Text className='text-lg font-bold mb-2'>{t("seerr.details")}</Text>
      <Line label={t("seerr.status")}>{details.status}</Line>
      <Line label={t("seerr.original_title")}>{series.originalName}</Line>
      <Line label={t("seerr.series_type")}>
        {details.keywords.some((keyword) => keyword.id === ANIME_KEYWORD_ID)
          ? "Anime"
          : undefined}
      </Line>
      <Line label={t("seerr.release_dates")}>
        {releases.length > 0 && (
          <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap" }}>
            {releases.map((release) => (
              <View
                key={release.type}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginRight: 16,
                }}
              >
                <ReleaseIcon type={release.type} />
                <Text>{date(release.release_date)}</Text>
              </View>
            ))}
          </View>
        )}
      </Line>
      <Line label={t("seerr.first_air_date")}>{date(series.firstAirDate)}</Line>
      <Line label={t("seerr.next_air_date")}>
        {nextAirDate !== series.firstAirDate ? date(nextAirDate) : undefined}
      </Line>
      <Line label={t("seerr.revenue")}>{amount(movie.revenue)}</Line>
      <Line label={t("seerr.budget")}>{amount(movie.budget)}</Line>
      <Line label={t("seerr.original_language")}>
        {nameIn(
          language,
          "language",
          details.originalLanguage,
          details.spokenLanguages?.find(
            (spoken) => spoken.iso_639_1 === details.originalLanguage,
          )?.name,
        )}
      </Line>
      <Line label={t("seerr.production_country")}>
        {list(
          details.productionCountries?.map((country) =>
            nameIn(language, "region", country.iso_3166_1, country.name),
          ),
        )}
      </Line>
      <Line label={t("seerr.studios")}>
        {list(details.productionCompanies?.map((company) => company.name))}
      </Line>
      <Line label={t("seerr.network")}>
        {list(series.networks?.map((network) => network.name))}
      </Line>
      <Line label={t("seerr.currently_streaming_on")}>
        {list(
          uniqBy(
            details.watchProviders?.find(
              (provider) => provider.iso_3166_1 === region,
            )?.flatrate,
            "name",
          ).map((provider) => provider.name),
        )}
      </Line>
    </View>
  );
};
