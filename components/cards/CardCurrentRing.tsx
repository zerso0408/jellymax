import { StyleSheet, View } from "react-native";
import { CARD_LAYOUTS, type CardKind } from "@/components/cards/CardData";
import { Colors } from "@/constants/Colors";

/**
 * An accent ring around a card's artwork, for `CardSlots.overlay`: the item
 * the page shows, in a row of its neighbours.
 */
export const CardCurrentRing: React.FC<{ kind: CardKind }> = ({ kind }) => (
  <View
    testID='card-current-ring'
    pointerEvents='none'
    style={[
      StyleSheet.absoluteFill,
      {
        borderRadius: CARD_LAYOUTS[kind].cornerRadius,
        borderWidth: 2.5,
        borderColor: Colors.primary,
      },
    ]}
  />
);
