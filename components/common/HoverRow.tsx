import { useState } from "react";
import {
  Platform,
  TouchableOpacity,
  type TouchableOpacityProps,
} from "react-native";

/** A list's row: lit under the mouse on web, the plain touchable elsewhere. */
export const HoverRow: React.FC<TouchableOpacityProps> = ({
  style,
  ...props
}) => {
  const [hovered, setHovered] = useState(false);
  if (Platform.OS !== "web")
    return <TouchableOpacity style={style} {...props} />;

  return (
    <TouchableOpacity
      {...props}
      {...({
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
      } as object)}
      style={[
        { borderRadius: 10 },
        hovered && !props.disabled
          ? { backgroundColor: "rgba(255,255,255,0.08)" }
          : null,
        style,
      ]}
    />
  );
};
