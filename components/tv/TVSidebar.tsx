import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, type ViewInstance } from "react-native";
import { Text } from "@/components/common/Text";
import { useTVFocusAnimation } from "@/components/tv/hooks/useTVFocusAnimation";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";

/** The sidebar's width while the focus is on it. */
export const TV_SIDEBAR_WIDTH = scaleSize(300);
// An item's icon and the room around it: all the folded sidebar shows.
const ITEM_PADDING = scaleSize(18);
const ICON_SIZE = scaleSize(30);
export const TV_SIDEBAR_RIGHT_PADDING = scaleSize(12);
// The sidebar hugs the screen's left edge, past the safe area the pages keep,
// leaving only the room the focused item's scale needs.
export const TV_SIDEBAR_LEFT_PADDING = scaleSize(12);
const SIDEBAR_ANIMATION_MS = 220;
/**
 * How long a blurred sidebar item waits before the sidebar folds: walking
 * from one item to the next blurs one before the other takes the focus.
 */
const SIDEBAR_FOLD_DELAY_MS = 60;
/** The folded sidebar: an item's icon and the room around it. */
export const TV_SIDEBAR_FOLDED_WIDTH =
  TV_SIDEBAR_LEFT_PADDING +
  ITEM_PADDING * 2 +
  ICON_SIZE +
  TV_SIDEBAR_RIGHT_PADDING;

export type TVSidebarIcon = React.ComponentProps<typeof Ionicons>["name"];

/** One entry of a TV page's sidebar: its icon, and its name while open. */
export const TVSidebarItem: React.FC<{
  label: string;
  icon: TVSidebarIcon;
  selected: boolean;
  /** Only the icon shows while the focus is in the pane. */
  folded: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onPress: () => void;
  itemRef?: React.Ref<ViewInstance>;
}> = ({ label, icon, selected, folded, onFocus, onBlur, onPress, itemRef }) => {
  const typography = useScaledTVTypography();
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount: 1.04, duration: 120, onFocus, onBlur });
  const color = focused ? "#000000" : selected ? "#FFFFFF" : "#A3A3A3";

  return (
    <Pressable
      ref={itemRef}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityState={{ selected }}
    >
      <Animated.View
        style={[
          animatedStyle,
          {
            flexDirection: "row",
            alignItems: "center",
            alignSelf: folded ? "flex-start" : "stretch",
            gap: scaleSize(16),
            paddingHorizontal: ITEM_PADDING,
            paddingVertical: scaleSize(14),
            borderRadius: scaleSize(16),
            backgroundColor: focused
              ? "#FFFFFF"
              : selected
                ? "rgba(255,255,255,0.12)"
                : "transparent",
          },
        ]}
      >
        <Ionicons name={icon} size={ICON_SIZE} color={color} />
        {!folded && (
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: typography.callout,
              fontWeight: focused || selected ? "600" : "400",
              color,
            }}
          >
            {label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
};

/**
 * A sidebar that shows only its icons unless the focus is on it, so the pane
 * beside it gets the room: it opens while the focus is on one of its items
 * and folds when the focus goes into the pane.
 */
export const useTVFoldingSidebar = () => {
  const [folded, setFolded] = useState(true);
  const foldTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(foldTimer.current), []);

  const open = useCallback(() => {
    clearTimeout(foldTimer.current);
    setFolded(false);
  }, []);
  const fold = useCallback(() => {
    // The focus can reach the pane from the tab bar, never passing the
    // sidebar, whose blur alone folded it.
    clearTimeout(foldTimer.current);
    setFolded(true);
  }, []);
  const foldSoon = useCallback(() => {
    clearTimeout(foldTimer.current);
    foldTimer.current = setTimeout(
      () => setFolded(true),
      SIDEBAR_FOLD_DELAY_MS,
    );
  }, []);

  const width = useRef(new Animated.Value(TV_SIDEBAR_WIDTH)).current;
  useEffect(() => {
    Animated.timing(width, {
      toValue: folded ? TV_SIDEBAR_FOLDED_WIDTH : TV_SIDEBAR_WIDTH,
      duration: SIDEBAR_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      // Width is a layout property, which the native driver cannot animate.
      useNativeDriver: false,
    }).start();
  }, [folded, width]);

  return { folded, open, fold, foldSoon, width };
};
