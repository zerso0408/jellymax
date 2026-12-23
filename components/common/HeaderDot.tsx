import type React from "react";
import type { PropsWithChildren } from "react";
import { View } from "react-native";
import { HEADER_DOT_EDGE, HEADER_DOT_SIZE } from "@/constants/WebHeader";

/**
 * A coloured dot at the corner of a header's icon while something is on or
 * new. On web an icon lit in the accent says nothing: the accent is white,
 * as the icon is when nothing is on.
 */
export const HeaderDot: React.FC<
  PropsWithChildren<{ color: string; visible: boolean; testID?: string }>
> = ({ color, visible, testID, children }) => (
  <View>
    {children}
    {visible && (
      <View
        testID={testID}
        pointerEvents='none'
        style={{
          position: "absolute",
          top: -HEADER_DOT_EDGE,
          right: -HEADER_DOT_EDGE,
          width: HEADER_DOT_SIZE,
          height: HEADER_DOT_SIZE,
          borderRadius: HEADER_DOT_SIZE / 2,
          borderWidth: HEADER_DOT_EDGE,
          // Cut out of the icon, so it reads over the glyph's own strokes.
          borderColor: "black",
          backgroundColor: color,
        }}
      />
    )}
  </View>
);
