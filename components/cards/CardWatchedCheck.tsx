import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { Colors } from "@/constants/Colors";

/**
 * A green check on a watched card's artwork, for `CardSlots.overlay`. Top
 * right, where an unwatched card has its dot: one corner says either.
 */
export const CardWatchedCheck: React.FC = () => (
  <View
    testID='card-watched-check'
    pointerEvents='none'
    style={{
      position: "absolute",
      top: 6,
      right: 6,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.55)",
    }}
  >
    <Ionicons name='checkmark-circle' size={20} color={Colors.watched} />
  </View>
);
