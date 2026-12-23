import { BlurView } from "expo-blur";
import { Platform, type StyleProp, View, type ViewStyle } from "react-native";
import { GlassSurface } from "@/components/common/GlassSurface";

/** Liquid Glass on Apple TV; Android TV has none and keeps a tint. */
export const tvUsesGlass = Platform.OS === "ios";

/**
 * The glass behind a TV surface (a button, a segmented control, a badge), as
 * a fill the size of its parent. Android TV keeps the translucent white the
 * surface had before, `fallback`.
 */
export const TVGlassFill: React.FC<{
  borderRadius: number;
  fallback: string;
  style?: StyleProp<ViewStyle>;
}> = ({ borderRadius, fallback, style }) => {
  const fill: ViewStyle = {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius,
  };
  return tvUsesGlass ? (
    <GlassSurface
      testID='tv-glass'
      pointerEvents='none'
      style={[fill, { overflow: "hidden" }, style]}
    />
  ) : (
    <View
      testID='tv-glass'
      pointerEvents='none'
      style={[fill, { backgroundColor: fallback }, style]}
    />
  );
};

/**
 * The tint inside a TV panel, under its text. Glass needs only a breath of
 * it to keep the text readable over a bright backdrop; the blur needs more.
 */
export const TV_PANEL_TINT = tvUsesGlass
  ? "rgba(0,0,0,0.15)"
  : "rgba(0,0,0,0.3)";

/**
 * A panel behind text on a TV page (the overview, a badge, an option): glass
 * on Apple TV, the light blur it was before on Android TV.
 */
export const TVGlassPanel: React.FC<{
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
}> = ({ style, testID, children }) =>
  tvUsesGlass ? (
    <GlassSurface testID={testID} style={[{ overflow: "hidden" }, style]}>
      {children}
    </GlassSurface>
  ) : (
    <BlurView intensity={10} tint='light' testID={testID} style={style}>
      {children}
    </BlurView>
  );
