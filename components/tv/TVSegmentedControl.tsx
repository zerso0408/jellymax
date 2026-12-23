import { Animated, Pressable, View, type ViewInstance } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";
import { useTVFocusAnimation } from "./hooks/useTVFocusAnimation";
import { TVGlassFill } from "./TVGlass";

const PILL_RADIUS = scaleSize(999);
// Neighbouring buttons share one width on TV: uneven ones read as a bug.
const SEGMENT_MIN_WIDTH = scaleSize(200);

export interface TVSegment<K extends string> {
  key: K;
  label: string;
}

interface SegmentProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  onFocus: () => void;
  onBlur: () => void;
  ref?: React.Ref<ViewInstance>;
}

const Segment: React.FC<SegmentProps> = ({
  label,
  selected,
  onPress,
  onFocus,
  onBlur,
  ref,
}) => {
  const typography = useScaledTVTypography();
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount: 1.06, duration: 140, onFocus, onBlur });

  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
    >
      <Animated.View
        style={[
          animatedStyle,
          {
            minWidth: SEGMENT_MIN_WIDTH,
            alignItems: "center",
            paddingHorizontal: scaleSize(36),
            paddingVertical: scaleSize(14),
            borderRadius: PILL_RADIUS,
            backgroundColor: focused
              ? "#FFFFFF"
              : selected
                ? "rgba(255,255,255,0.22)"
                : "transparent",
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: scaleSize(8) },
            shadowOpacity: focused ? 0.45 : 0,
            shadowRadius: scaleSize(16),
          },
        ]}
      >
        <Text
          style={{
            fontSize: typography.callout,
            fontWeight: focused || selected ? "600" : "500",
            color: focused
              ? "#000000"
              : selected
                ? "#FFFFFF"
                : "rgba(255,255,255,0.65)",
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
};

interface Props<K extends string> {
  segments: TVSegment<K>[];
  selected: K;
  onSelect: (key: K) => void;
  /** The selected segment, for a screen that moves the focus onto it. */
  selectedRef?: React.Ref<ViewInstance>;
  /** Whether one of the segments holds the focus. */
  onFocusChange?: (focused: boolean) => void;
}

/**
 * A segmented control in the tvOS style: the segments sit in one pill of
 * glass, the selected one filled, the focused one white and lifted. The parent
 * places it; it is as wide as its segments.
 */
export const TVSegmentedControl = <K extends string>({
  segments,
  selected,
  onSelect,
  selectedRef,
  onFocusChange,
}: Props<K>) => (
  <View
    style={{
      flexDirection: "row",
      gap: scaleSize(4),
      padding: scaleSize(6),
      borderRadius: PILL_RADIUS,
      overflow: "visible",
    }}
  >
    {/* The pill the segments sit in is glass on Apple TV. */}
    <TVGlassFill borderRadius={PILL_RADIUS} fallback='rgba(255,255,255,0.08)' />
    {segments.map((segment) => (
      <Segment
        key={segment.key}
        label={segment.label}
        selected={segment.key === selected}
        onPress={() => onSelect(segment.key)}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        ref={segment.key === selected ? selectedRef : undefined}
      />
    ))}
  </View>
);
