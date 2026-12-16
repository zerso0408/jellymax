import { useState } from "react";
import { Pressable, type StyleProp, type TextStyle } from "react-native";
import { Text } from "@/components/common/Text";

/**
 * A text cut to a few lines that a tap opens in full, and a second tap closes.
 * Its own press, so a tap on it inside a pressable row reads the text rather
 * than opening the row.
 */
export const ExpandableText: React.FC<{
  text: string;
  lines: number;
  // NativeWind hands a className given here to the component as `style`.
  className?: string;
  style?: StyleProp<TextStyle>;
}> = ({ text, lines, style }) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <Pressable
      onPress={() => setExpanded((value) => !value)}
      accessibilityRole='button'
      accessibilityState={{ expanded }}
    >
      <Text numberOfLines={expanded ? undefined : lines} style={style}>
        {text}
      </Text>
    </Pressable>
  );
};
