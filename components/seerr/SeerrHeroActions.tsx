import type React from "react";
import { ActivityIndicator, View } from "react-native";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";
import {
  HeaderIcon,
  type HeaderIconName,
} from "@/components/common/HeaderIcon";
import { HoverTouchable } from "@/components/common/HoverTouchable";
import { Text } from "@/components/common/Text";
import { ItemActionCell } from "@/components/item/ItemActionCell";
import { RoundButton } from "@/components/RoundButton";
import { HOVER_SCALE_BUTTON } from "@/constants/Hover";

/** The pill's height, Play's on an item's page. */
const PILL_HEIGHT = 48;

/**
 * A Seerr title's main action in a large window, drawn as an item page's
 * Play: a glass pill on Liquid Glass, a quiet one elsewhere.
 */
export const SeerrHeroPill: React.FC<{
  label: string;
  icon: HeaderIconName;
  onPress?: () => void;
  loading?: boolean;
  testID?: string;
}> = ({ label, icon, onPress, loading = false, testID }) => (
  <HoverTouchable
    hoverScale={HOVER_SCALE_BUTTON}
    testID={testID}
    accessibilityRole='button'
    accessibilityLabel={label}
    disabled={loading || !onPress}
    onPress={onPress}
  >
    <View
      style={{
        height: PILL_HEIGHT,
        borderRadius: PILL_HEIGHT / 2,
        overflow: "hidden",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingHorizontal: 16,
        ...(hasLiquidGlass
          ? null
          : {
              backgroundColor: "rgba(255,255,255,0.14)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.25)",
            }),
      }}
    >
      {hasLiquidGlass && (
        <GlassSurface
          interactive
          style={{ position: "absolute", inset: 0, borderRadius: 999 }}
        />
      )}
      {loading ? (
        <ActivityIndicator color='white' />
      ) : (
        <>
          <HeaderIcon name={icon} size={20} />
          <Text numberOfLines={1} style={{ fontWeight: "700", fontSize: 16 }}>
            {label}
          </Text>
        </>
      )}
    </View>
  </HoverTouchable>
);

/**
 * One of a Seerr title's other actions beside that pill, as an item page's
 * watchlist or favorite: its symbol with a word below it.
 */
export const SeerrActionCell: React.FC<{
  label: string;
  icon: HeaderIconName;
  onPress: () => void;
  /** What a screen reader says, where the word below is short for it. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  selected?: boolean;
  disabled?: boolean;
}> = ({
  label,
  icon,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  selected,
  disabled = false,
}) => (
  <ItemActionCell label={label}>
    <RoundButton
      size='large'
      onPress={disabled ? undefined : onPress}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected, disabled }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <HeaderIcon name={icon} />
    </RoundButton>
  </ItemActionCell>
);
