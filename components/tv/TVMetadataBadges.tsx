import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { View } from "react-native";
import { Badge } from "@/components/Badge";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";

export interface TVMetadataBadgesProps {
  year?: number | null;
  duration?: string | null;
  /** "Ends at 22:45", after the duration. */
  endsAt?: string | null;
  officialRating?: string | null;
  communityRating?: number | null;
  /** Resolution, dynamic range and sound, "4K", "Dolby Vision", "Dolby Atmos". */
  formats?: string[];
  /** Extra badges to sit at the end of the row. */
  trailing?: React.ReactNode;
}

export const TVMetadataBadges: React.FC<TVMetadataBadgesProps> = React.memo(
  ({
    year,
    duration,
    endsAt,
    officialRating,
    communityRating,
    formats,
    trailing,
  }) => {
    const typography = useScaledTVTypography();

    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: scaleSize(16),
          marginBottom: scaleSize(24),
        }}
      >
        {year != null && (
          <Text style={{ color: "white", fontSize: typography.body }}>
            {year}
          </Text>
        )}
        {duration && (
          <Text style={{ color: "white", fontSize: typography.body }}>
            {duration}
          </Text>
        )}
        {endsAt && (
          <Text
            style={{
              color: "rgba(255,255,255,0.7)",
              fontSize: typography.body,
            }}
          >
            {endsAt}
          </Text>
        )}
        {officialRating && <Badge text={officialRating} variant='gray' />}
        {communityRating != null && (
          <Badge
            text={communityRating.toFixed(1)}
            variant='gray'
            iconLeft={<Ionicons name='star' size={16} color='gold' />}
          />
        )}
        {formats?.map((format) => (
          <Badge key={format} text={format} variant='gray' />
        ))}
        {trailing}
      </View>
    );
  },
);
