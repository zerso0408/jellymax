import type React from "react";
import { View } from "react-native";
import { Text } from "@/components/common/Text";

/**
 * One rating on an item page as plain text, its icon before it: the page's
 * ratings line reads as a line, as Apple's TV app writes it, not as pills.
 */
export const PlainRating: React.FC<{
  text: string | number;
  icon?: React.ReactNode;
}> = ({ text, icon }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
    {icon}
    <Text style={{ fontSize: 14, color: "#d4d4d4" }}>{text}</Text>
  </View>
);
