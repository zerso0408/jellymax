import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { PropsWithChildren, Ref } from "react";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { GlassSurface } from "@/components/common/GlassSurface";
import {
  SEARCH_BAR_GAP,
  SEARCH_BAR_HEIGHT,
  SEARCH_BAR_MAX_WIDTH,
  SEARCH_BAR_ONE_ROW_MIN_WIDTH,
} from "@/constants/Search";
import { SEARCH_TAB_ROW_HEIGHT } from "@/constants/Values";
import { useSettledPaneWidth } from "@/hooks/useSidebarPane";

/** The room the bar takes under the navigation bar, in a window this wide. */
export const searchBarWideHeight = (windowWidth: number) =>
  SEARCH_BAR_HEIGHT +
  SEARCH_BAR_GAP +
  (windowWidth < SEARCH_BAR_ONE_ROW_MIN_WIDTH
    ? SEARCH_TAB_ROW_HEIGHT + SEARCH_BAR_GAP
    : 0);

const fill: ViewStyle = { position: "absolute", inset: 0 };

/**
 * The search field of iPad and Mac, held over the page with the page's
 * buttons (`children`) beside it. The system's own field always spans the
 * window there, and a centred one takes the place of the tab bar.
 */
export const SearchBarWide: React.FC<
  PropsWithChildren<{
    ref?: Ref<TextInputInstance>;
    top: number;
    /** Kept free before the field, for a button over that corner. */
    leadingRoom?: number;
    value: string;
    onChangeText: (text: string) => void;
  }>
> = ({ ref, top, leadingRoom = 0, value, onChangeText, children }) => {
  const { t } = useTranslation();
  // At the width the page will have: coming in beside the sidebar, it slides
  // in whole instead of running off the right edge (useSettledPaneWidth).
  const width = useSettledPaneWidth();
  const oneRow = useWindowDimensions().width >= SEARCH_BAR_ONE_ROW_MIN_WIDTH;

  return (
    <View
      pointerEvents='box-none'
      style={{ position: "absolute", top: 0, left: 0, width }}
    >
      {/* Dark under the bars, for what scrolls by behind them. */}
      <LinearGradient
        pointerEvents='none'
        colors={["rgba(0,0,0,0.75)", "rgba(0,0,0,0.5)", "transparent"]}
        locations={[0, 0.6, 1]}
        style={fill}
      />
      <View
        pointerEvents='box-none'
        style={{
          paddingTop: top,
          paddingBottom: SEARCH_BAR_GAP,
          paddingHorizontal: 16,
          paddingLeft: Math.max(16, leadingRoom),
          flexDirection: oneRow ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: SEARCH_BAR_GAP,
        }}
      >
        <GlassSurface
          style={{
            height: SEARCH_BAR_HEIGHT,
            borderRadius: SEARCH_BAR_HEIGHT / 2,
            maxWidth: SEARCH_BAR_MAX_WIDTH,
            ...(oneRow ? { flex: 1 } : { width: "100%" }),
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 14,
            gap: 8,
          }}
        >
          <Ionicons name='search' size={18} color='rgba(255,255,255,0.7)' />
          <TextInput
            ref={ref}
            testID='search-field'
            value={value}
            onChangeText={onChangeText}
            placeholder={t("search.search")}
            placeholderTextColor='rgba(255,255,255,0.55)'
            accessibilityLabel={t("search.search")}
            returnKeyType='search'
            autoCorrect={false}
            style={{ flex: 1, height: "100%", color: "#FFFFFF", fontSize: 17 }}
          />
          {value ? (
            <Pressable
              accessibilityRole='button'
              accessibilityLabel={t("search.clear_recent")}
              hitSlop={10}
              onPress={() => onChangeText("")}
            >
              <Ionicons
                name='close-circle'
                size={18}
                color='rgba(255,255,255,0.6)'
              />
            </Pressable>
          ) : null}
        </GlassSurface>
        <View className='flex-row items-center' style={{ gap: 8 }}>
          {children}
        </View>
      </View>
    </View>
  );
};
