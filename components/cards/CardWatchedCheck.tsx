import { Ionicons } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";
import { Colors } from "@/constants/Colors";

const SIZE = 22;

/**
 * A green check on a watched card's artwork, for `CardSlots.overlay`. Top
 * right, where an unwatched card has its dot: one corner says either.
 *
 * iOS draws its own `checkmark.circle.fill`, a white tick cut into a green
 * disc, as Photos and Reminders mark a selection. A white backing behind it
 * fills the tick, so the artwork never shows through, and a soft shadow lifts
 * it off a bright still. Android, with no SF Symbols, gets the same shape.
 */
export const CardWatchedCheck: React.FC = () => (
  <View
    testID='card-watched-check'
    pointerEvents='none'
    style={{
      position: "absolute",
      top: 7,
      right: 7,
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      backgroundColor: "#FFFFFF",
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOpacity: 0.35,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 3,
    }}
  >
    <SymbolView
      name='checkmark.circle.fill'
      type='palette'
      colors={["#FFFFFF", Colors.watched]}
      size={SIZE}
      fallback={
        <Ionicons name='checkmark-circle' size={SIZE} color={Colors.watched} />
      }
    />
  </View>
);
