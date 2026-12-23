import type React from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import { GlassSurface, hasLiquidGlass } from "./GlassSurface";

/**
 * The surface of a chip that is not selected: the system's glass on iOS 26,
 * elsewhere the dark fill the chips had. A selected chip keeps its accent
 * fill, the way iOS marks a chosen one.
 */
export const GlassChip: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** The fill where there is no Liquid Glass. */
  fallbackColor?: string;
}> = ({ children, style, fallbackColor = "#171717" }) =>
  hasLiquidGlass ? (
    <GlassSurface
      interactive
      style={[{ borderRadius: 999, overflow: "hidden" }, style]}
    >
      {children}
    </GlassSurface>
  ) : (
    <View
      style={[{ borderRadius: 999, backgroundColor: fallbackColor }, style]}
    >
      {children}
    </View>
  );
