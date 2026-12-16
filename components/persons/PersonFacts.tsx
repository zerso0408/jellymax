import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";
import { Text } from "@/components/common/Text";
import { personFacts } from "@/utils/personFacts";

// As the credit lines on an item's page: label, then the value beside it.
const LABEL_MIN_WIDTH = 96;

interface Props extends ViewProps {
  person: BaseItemDto;
}

/**
 * A person's dates and birthplace under the name, laid out as an item's
 * credits are. A line Jellyfin has nothing for is left out, and with none
 * the block draws nothing.
 */
export const PersonFacts: React.FC<Props> = ({ person, ...props }) => {
  const { t, i18n } = useTranslation();
  const facts = useMemo(() => personFacts(person), [person]);

  // Jellyfin stores the day at midnight UTC: formatted in UTC, it stays the
  // same day in every time zone.
  const formatDate = (date: Date) =>
    date.toLocaleDateString(i18n.language, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

  const lines: { key: string; label: string; value: string }[] = [];
  if (facts.born) {
    lines.push({
      key: "born",
      label: t("person.born"),
      // The age goes with the birth while the person lives, with the death
      // after.
      value:
        facts.age !== undefined && !facts.died
          ? t("person.date_with_age", {
              date: formatDate(facts.born),
              age: facts.age,
            })
          : formatDate(facts.born),
    });
  }
  if (facts.died) {
    lines.push({
      key: "died",
      label: t("person.died"),
      value:
        facts.age !== undefined
          ? t("person.date_with_age", {
              date: formatDate(facts.died),
              age: facts.age,
            })
          : formatDate(facts.died),
    });
  }
  if (facts.birthplace) {
    lines.push({
      key: "birthplace",
      label: t("person.birthplace"),
      value: facts.birthplace,
    });
  }

  if (lines.length === 0) return null;

  return (
    <View {...props}>
      {lines.map((line) => (
        <View key={line.key} className='flex flex-row mb-1'>
          <Text
            className='text-neutral-400 mr-2'
            style={{ minWidth: LABEL_MIN_WIDTH }}
          >
            {line.label}
          </Text>
          <Text className='flex-1'>{line.value}</Text>
        </View>
      ))}
    </View>
  );
};
