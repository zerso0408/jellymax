import { View } from "react-native";
import { CARD_LAYOUTS, type CardKind } from "./CardData";

/** Placeholder cards shown while a row loads, sized like the real ones. */
export const CardRowSkeleton: React.FC<{
  kind: CardKind;
  count?: number;
  /** The row's card width, where it differs from the kind's (large window). */
  cardWidth?: number;
}> = ({ kind, count = 3, cardWidth }) => {
  const layout = CARD_LAYOUTS[kind];
  const width = cardWidth ?? layout.cardWidth;

  return (
    <View
      style={{
        flexDirection: "row",
        gap: layout.spacing,
        paddingHorizontal: layout.contentInset,
        paddingVertical: layout.verticalPadding,
      }}
    >
      {Array.from({ length: count }, (_, i) => i).map((i) => (
        <View
          key={i}
          style={{
            width,
            height: width / layout.aspectRatio,
            borderRadius: layout.cornerRadius,
            backgroundColor: "#171717",
          }}
        />
      ))}
    </View>
  );
};
