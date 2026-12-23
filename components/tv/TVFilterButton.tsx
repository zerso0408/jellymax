import React from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";
import { useTVFocusAnimation } from "./hooks/useTVFocusAnimation";
import { TVGlassFill, tvUsesGlass } from "./TVGlass";

const RADIUS = scaleSize(10);

export interface TVFilterButtonProps {
  label: string;
  value: string;
  onPress: () => void;
  hasTVPreferredFocus?: boolean;
  disabled?: boolean;
  hasActiveFilter?: boolean;
}

export const TVFilterButton: React.FC<TVFilterButtonProps> = ({
  label,
  value,
  onPress,
  hasTVPreferredFocus = false,
  disabled = false,
  hasActiveFilter = false,
}) => {
  const typography = useScaledTVTypography();
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount: 1.04, duration: 120 });

  return (
    <Pressable
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      hasTVPreferredFocus={hasTVPreferredFocus && !disabled}
      disabled={disabled}
      focusable={!disabled}
    >
      <Animated.View style={animatedStyle}>
        <View
          style={{
            // At rest the glass alone on Apple TV, an active filter lit
            // a little over it; focused, the white fill as before.
            backgroundColor: focused
              ? "#fff"
              : hasActiveFilter
                ? "rgba(255, 255, 255, 0.25)"
                : tvUsesGlass
                  ? "transparent"
                  : "rgba(255,255,255,0.1)",
            borderRadius: RADIUS,
            paddingVertical: scaleSize(10),
            paddingHorizontal: scaleSize(16),
            flexDirection: "row",
            alignItems: "center",
            gap: scaleSize(8),
            borderWidth: hasActiveFilter && !focused ? scaleSize(1) : 0,
            borderColor: "rgba(255, 255, 255, 0.4)",
          }}
        >
          {!focused && (
            <TVGlassFill borderRadius={RADIUS} fallback='transparent' />
          )}
          {label ? (
            <Text
              style={{
                fontSize: typography.callout,
                color: focused ? "#444" : "#bbb",
              }}
            >
              {label}
            </Text>
          ) : null}
          <Text
            style={{
              fontSize: typography.callout,
              color: focused ? "#000" : "#FFFFFF",
              fontWeight: "500",
            }}
            numberOfLines={1}
          >
            {value}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
};
