import { MaterialIcons } from "@expo/vector-icons";
import { type ComponentProps, useState } from "react";
import { TouchableOpacity, View, type ViewInstance } from "react-native";
import { Text } from "@/components/common/Text";
import { WEB_PLAYER_ICON_SIZE } from "@/constants/WebPlayer";

type IconName = ComponentProps<typeof MaterialIcons>["name"];

interface IconProps {
  icon: IconName;
  /** The browser's tooltip, and the name read out. */
  label: string;
  /** A number in the icon: the seconds a skip jumps. */
  count?: number;
  mirrored?: boolean;
  size?: number;
  disabled?: boolean;
}

/** An icon of the player's bar, lit under the mouse. Alone it is a menu's trigger. */
export const WebBarIcon: React.FC<IconProps> = ({
  icon,
  label,
  count,
  mirrored = false,
  size = WEB_PLAYER_ICON_SIZE,
  disabled = false,
}) => {
  const [hovered, setHovered] = useState(false);
  return (
    <View
      ref={(node: ViewInstance | null) => {
        // react-native-web has no prop for the browser's tooltip.
        if (node) (node as unknown as HTMLElement).title = label;
      }}
      {...({
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
      } as object)}
      style={{
        width: 40,
        height: 40,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.3 : 1,
        backgroundColor:
          hovered && !disabled ? "rgba(255,255,255,0.15)" : "transparent",
      }}
    >
      <MaterialIcons
        name={icon}
        size={size}
        color='white'
        style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined}
      />
      {count !== undefined && (
        <Text
          style={{
            position: "absolute",
            top: 16,
            fontSize: 9,
            lineHeight: 11,
            fontWeight: "700",
            color: "white",
          }}
        >
          {count}
        </Text>
      )}
    </View>
  );
};

export const WebBarButton: React.FC<
  IconProps & { onPress?: () => void; testID?: string }
> = ({ onPress, testID, ...icon }) => (
  <TouchableOpacity
    testID={testID}
    onPress={onPress}
    disabled={!onPress}
    activeOpacity={0.7}
    accessibilityRole='button'
    accessibilityLabel={icon.label}
  >
    <WebBarIcon {...icon} disabled={!onPress} />
  </TouchableOpacity>
);
