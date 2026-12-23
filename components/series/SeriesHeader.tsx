import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { useMemo } from "react";
import { View } from "react-native";
import { Text } from "../common/Text";
import { ItemCredits } from "../item/ItemCredits";
import { Ratings } from "../Ratings";

interface Props {
  item: BaseItemDto;
  /** Between the badges and the overview: the page's Play and its actions. */
  actions?: React.ReactNode;
  /**
   * A large window's order, as on a film's page there: the logo and the
   * name are on the poster, so Play first, then the overview and one line
   * of years and ratings. The credits are among the page's facts.
   */
  wide?: boolean;
}

export const SeriesHeader = ({ item, actions, wide }: Props) => {
  const startYear = useMemo(() => {
    if (item?.StartDate) {
      return new Date(item.StartDate)
        .toLocaleDateString("sv-SE", {
          calendar: "gregory",
          year: "numeric",
        })
        .toString()
        .trim();
    }
    return item.ProductionYear?.toString().trim();
  }, [item]);

  const endYear = useMemo(() => {
    if (item.EndDate) {
      return new Date(item.EndDate)
        .toLocaleDateString("sv-SE", {
          calendar: "gregory",
          year: "numeric",
        })
        .toString()
        .trim();
    }
    return "";
  }, [item]);

  const yearString = useMemo(() => {
    if (startYear && endYear) {
      if (startYear === endYear) return startYear;
      return `${startYear} - ${endYear}`;
    }
    if (startYear) {
      return startYear;
    }
    if (endYear) {
      return endYear;
    }
    return "";
  }, [startYear, endYear]);

  if (wide)
    return (
      <View className='px-4 pb-4'>
        {actions}
        <Text>{item?.Overview}</Text>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            columnGap: 12,
            rowGap: 4,
            marginTop: 12,
          }}
        >
          {Boolean(yearString) && (
            <Text style={{ fontSize: 14, color: "#d4d4d4" }}>{yearString}</Text>
          )}
          {/* The age rating stands beside the genres on the poster. */}
          <Ratings item={item} plain hideOfficialRating />
        </View>
      </View>
    );

  return (
    <View className='px-4 py-4'>
      <Text className='text-3xl font-bold' style={{ lineHeight: 38 }}>
        {item?.Name}
      </Text>
      {Boolean(yearString) && (
        // An explicit line height: without one the descenders spill past the
        // text's box, and whatever follows is laid out against the box.
        <Text
          className='opacity-50'
          style={{ lineHeight: 20, marginBottom: 16 }}
        >
          {yearString}
        </Text>
      )}
      {/* The trailer is one of the actions under Play. */}
      <Ratings item={item} plain className='mb-2' />
      {actions}
      <Text>{item?.Overview}</Text>
      <ItemCredits people={item.People} className='mt-4' />
    </View>
  );
};
