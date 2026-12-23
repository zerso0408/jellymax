import React from "react";
import {
  Animated,
  Pressable,
  View,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import { Text } from "@/components/common/Text";
import { SeerrIssueColors } from "@/constants/Colors";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";
import { useTVFocusAnimation } from "./hooks/useTVFocusAnimation";
import { TVGlassFill, tvUsesGlass } from "./TVGlass";

export interface TVButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "glass" | "warning";
  hasTVPreferredFocus?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  scaleAmount?: number;
  square?: boolean;
  refSetter?: (ref: ViewInstance | null) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  nextFocusDown?: number;
  nextFocusUp?: number;
  /**
   * What an icon-only button does, read out by VoiceOver and shown under it
   * while it has the focus, so a row of symbols explains itself. The room
   * for it is kept whether shown or not, so the page never shifts.
   */
  label?: string;
}

// Wider than any square button, so a label of two words stays on one line.
const LABEL_WIDTH = scaleSize(320);
const BUTTON_RADIUS = scaleSize(12);

const getButtonStyles = (
  variant: "primary" | "secondary" | "glass" | "warning",
  focused: boolean,
) => {
  switch (variant) {
    case "warning":
      // Seerr's issue yellow, as the phone's report button.
      return {
        backgroundColor: focused
          ? SeerrIssueColors.focused
          : SeerrIssueColors.background,
        borderWidth: scaleSize(2),
        borderColor: focused
          ? "rgba(255, 255, 255, 0.9)"
          : SeerrIssueColors.border,
      };
    case "glass":
      return {
        // Constant border width, color swaps only — toggling width would
        // relayout the row on every focus move.
        backgroundColor: focused
          ? "rgba(255, 255, 255, 0.25)"
          : "rgba(255, 255, 255, 0.1)",
        borderWidth: scaleSize(2),
        borderColor: focused
          ? "rgba(255, 255, 255, 0.9)"
          : "rgba(255, 255, 255, 0)",
      };
    case "secondary":
      return {
        backgroundColor: focused
          ? "rgba(255, 255, 255, 0.3)"
          : "rgba(255, 255, 255, 0.15)",
        borderWidth: scaleSize(2),
        borderColor: focused
          ? "rgba(255, 255, 255, 0.9)"
          : "rgba(255, 255, 255, 0)",
      };
    default:
      // The fill itself must signal focus: a white-on-white border ring is
      // invisible on this solid fill, and Android TV devices don't reliably
      // render the iOS glow, so dim the resting fill and go fully opaque +
      // glow when focused.
      return {
        backgroundColor: focused ? "#ffffff" : "rgba(255, 255, 255, 0.7)",
        borderWidth: 0,
        borderColor: "transparent",
      };
  }
};

export const TVButton: React.FC<TVButtonProps> = ({
  onPress,
  children,
  variant = "primary",
  hasTVPreferredFocus = false,
  disabled = false,
  style,
  scaleAmount = 1.04,
  square = false,
  refSetter,
  onFocus,
  onBlur,
  nextFocusDown,
  nextFocusUp,
  label,
}) => {
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount, onFocus, onBlur });
  const typography = useScaledTVTypography();
  const labelSize = typography.callout * 0.8;

  const buttonStyles = getButtonStyles(variant, focused);
  // The translucent buttons stand on glass on Apple TV: at rest the glass
  // alone, focused the lighter fill and the white ring over it.
  const onGlass =
    tvUsesGlass && (variant === "secondary" || variant === "glass");

  return (
    <Pressable
      ref={refSetter}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      hasTVPreferredFocus={hasTVPreferredFocus && !disabled}
      disabled={disabled}
      focusable={!disabled}
      nextFocusDown={nextFocusDown}
      nextFocusUp={nextFocusUp}
    >
      <Animated.View style={[animatedStyle, style]}>
        <View
          style={{
            backgroundColor:
              onGlass && !focused
                ? "transparent"
                : buttonStyles.backgroundColor,
            borderWidth: buttonStyles.borderWidth,
            borderColor: buttonStyles.borderColor,
            borderRadius: BUTTON_RADIUS,
            paddingVertical: scaleSize(18),
            paddingHorizontal: square ? scaleSize(18) : scaleSize(32),
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            minWidth: square ? undefined : scaleSize(180),
            // tvOS-only centered glow. Do NOT add elevation for Android: it
            // renders as an offset drop shadow *outside* the button (a
            // detached glow blob), and shadowOpacity/shadowRadius are iOS
            // props. Android TV's focus signal is the fill/border swap plus
            // the scale animation, matching leanback conventions.
            shadowColor: "#fff",
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: focused ? 0.5 : 0,
            shadowRadius: focused ? scaleSize(15) : 0,
          }}
        >
          {onGlass && (
            <TVGlassFill borderRadius={BUTTON_RADIUS} fallback='transparent' />
          )}
          {children}
        </View>
      </Animated.View>
      {label !== undefined && (
        <View
          style={{
            height: labelSize * 1.3 + scaleSize(10),
            overflow: "visible",
          }}
        >
          {focused && (
            <Text
              testID='tv-button-label'
              numberOfLines={1}
              style={{
                position: "absolute",
                top: scaleSize(10),
                left: "50%",
                width: LABEL_WIDTH,
                marginLeft: -LABEL_WIDTH / 2,
                textAlign: "center",
                fontSize: labelSize,
                fontWeight: "600",
                color: "#FFFFFF",
              }}
            >
              {label}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
};
