import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";
import { TVAgeRating } from "./TVAgeRating";

export interface TVMetadataBadgesProps {
  /** A year, or a series' run, "1989 - 2026". */
  year?: number | string | null;
  duration?: string | null;
  /** A count after the running time, a season's "13 Episoden". */
  count?: string | null;
  /** "Ends at 22:45", in the quieter line under the facts. */
  endsAt?: string | null;
  officialRating?: string | null;
  communityRating?: number | null;
  /** Resolution, dynamic range and sound, "4K", "Dolby Vision", "Dolby Atmos". */
  formats?: string[];
  /** Extra notes for the quieter line, after the end time (the awards). */
  trailing?: React.ReactNode;
}

/**
 * The facts under a TV item's title, in a fixed order with a dot between
 * them: year • running time • rating • stars • formats. What only adds to
 * them, the time it ends and the awards, sits dimmed in a line of its own,
 * so the first line reads the same on every page.
 */
export const TVMetadataBadges: React.FC<TVMetadataBadgesProps> = React.memo(
  ({
    year,
    duration,
    count,
    endsAt,
    officialRating,
    communityRating,
    formats,
    trailing,
  }) => {
    const typography = useScaledTVTypography();
    const factStyle = { color: "white", fontSize: typography.body };

    const facts: { key: string; node: React.ReactNode }[] = [];
    if (year != null)
      facts.push({ key: "year", node: <Text style={factStyle}>{year}</Text> });
    if (duration)
      facts.push({
        key: "duration",
        node: <Text style={factStyle}>{duration}</Text>,
      });
    if (count)
      facts.push({
        key: "count",
        node: <Text style={factStyle}>{count}</Text>,
      });
    if (officialRating)
      facts.push({
        key: "rating",
        node: <TVAgeRating rating={officialRating} />,
      });
    if (communityRating != null)
      facts.push({
        key: "stars",
        node: (
          <View
            testID='tv-community-rating'
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: scaleSize(6),
            }}
          >
            <Ionicons name='star' size={scaleSize(22)} color='gold' />
            <Text style={factStyle}>{communityRating.toFixed(1)}</Text>
          </View>
        ),
      });
    for (const format of formats ?? [])
      facts.push({
        key: `format-${format}`,
        node: <Text style={factStyle}>{format}</Text>,
      });

    const dot = (
      <Text
        style={{ color: "rgba(255,255,255,0.45)", fontSize: typography.body }}
      >
        •
      </Text>
    );

    return (
      <View style={{ marginBottom: scaleSize(24), gap: scaleSize(8) }}>
        {facts.length > 0 && (
          <View
            testID='tv-metadata-facts'
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              gap: scaleSize(12),
            }}
          >
            {facts.map((fact, index) => (
              <React.Fragment key={fact.key}>
                {index > 0 && dot}
                {fact.node}
              </React.Fragment>
            ))}
          </View>
        )}
        {(endsAt || trailing) && (
          <View
            testID='tv-metadata-notes'
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              gap: scaleSize(20),
              opacity: 0.7,
            }}
          >
            {endsAt && <Text style={factStyle}>{endsAt}</Text>}
            {trailing}
          </View>
        )}
      </View>
    );
  },
);
