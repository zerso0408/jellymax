import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";
import { Text } from "@/components/common/Text";
import { ItemCredits } from "./ItemCredits";

// The same label column as the credits above, so every line's value starts
// at one place.
const LABEL_MIN_WIDTH = 96;

interface Props extends ViewProps {
  item: BaseItemDto;
  /** The file's resolution, dynamic range and sound. */
  formats?: string[];
}

/** A label and its value, as the credits lines draw theirs. */
const FactLine: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => (
  <View className='flex flex-row mb-1'>
    <Text
      className='text-neutral-400 mr-2'
      style={{ minWidth: LABEL_MIN_WIDTH }}
    >
      {label}
    </Text>
    <Text className='flex-1'>{value}</Text>
  </View>
);

/**
 * The item's facts under its overview in a large window: the credits, then
 * studio, release date, original title, country and the file's quality. The phone shows only
 * the credits there.
 */
export const ItemFacts: React.FC<Props> = ({ item, formats, ...props }) => {
  const { t, i18n } = useTranslation();

  const studios = (item.Studios ?? [])
    .map((studio) => studio.Name)
    .filter(Boolean)
    .join(", ");
  const released = item.PremiereDate
    ? new Date(item.PremiereDate).toLocaleDateString(i18n.language, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
  const originalTitle =
    item.OriginalTitle && item.OriginalTitle !== item.Name
      ? item.OriginalTitle
      : null;
  const countries = (item.ProductionLocations ?? []).join(", ");

  return (
    <View {...props}>
      <ItemCredits people={item.People} />
      {studios ? (
        <FactLine label={t("item_card.facts.studios")} value={studios} />
      ) : null}
      {released ? (
        <FactLine label={t("item_card.facts.released")} value={released} />
      ) : null}
      {originalTitle ? (
        <FactLine
          label={t("item_card.facts.original_title")}
          value={originalTitle}
        />
      ) : null}
      {countries ? (
        <FactLine label={t("item_card.facts.country")} value={countries} />
      ) : null}
      {formats?.length ? (
        <FactLine
          label={t("item_card.facts.quality")}
          value={formats.join(" · ")}
        />
      ) : null}
    </View>
  );
};
