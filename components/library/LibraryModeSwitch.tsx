import { Platform, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { hasSwiftUI } from "@/utils/swiftUI";

// @expo/ui's SwiftUI views exist only where hasSwiftUI holds; a static import
// crashes the route tree on tvOS and on web at module load. Load them lazily.
const {
  Host,
  Picker,
  Text: SwiftUIText,
} = hasSwiftUI
  ? require("@expo/ui/swift-ui")
  : ({} as typeof import("@expo/ui/swift-ui"));
const { frame, pickerStyle, tag } = hasSwiftUI
  ? require("@expo/ui/swift-ui/modifiers")
  : ({} as typeof import("@expo/ui/swift-ui/modifiers"));

/**
 * The height the system gives a segmented control. A Host cannot size itself
 * to its content, so it is told.
 */
const SEGMENTED_CONTROL_HEIGHT = 36;

/**
 * In a header the control is drawn at the height of the glass buttons beside
 * it; told less, it spilled out under its box and stood lower and thicker.
 */
const HEADER_SEGMENTED_CONTROL_HEIGHT = 48;

export interface LibraryModeSegment<K extends string> {
  key: K;
  label: string;
}

interface Props<K extends string> {
  segments: LibraryModeSegment<K>[];
  selected: K;
  onSelect: (key: K) => void;
  /** As wide as its words, beside a title, rather than across the page. */
  compact?: boolean;
  /**
   * Its width where nothing gives it one, in a header: the system's control
   * cannot size itself to its segments there.
   */
  width?: number;
  /** In a screen's header, level with the buttons beside it. */
  inHeader?: boolean;
}

/**
 * The phone's switch between a library's overview and its full list: the
 * system's segmented control on iOS, the app's own on Android.
 */
export const LibraryModeSwitch = <K extends string>({
  segments,
  selected,
  onSelect,
  compact = false,
  width,
  inHeader = false,
}: Props<K>) => {
  if (Platform.OS === "ios" && !Platform.isTV) {
    return (
      <View
        className={compact ? "" : "mx-4"}
        style={width ? { width } : undefined}
      >
        {/* Scrolled under the transparent header, SwiftUI would move the
            control down by the safe area and leave it there. */}
        <Host
          style={{
            height: inHeader
              ? HEADER_SEGMENTED_CONTROL_HEIGHT
              : SEGMENTED_CONTROL_HEIGHT,
          }}
          ignoreSafeArea='all'
        >
          <Picker
            selection={selected}
            onSelectionChange={onSelect}
            modifiers={[
              pickerStyle("segmented"),
              ...(inHeader
                ? [frame({ height: HEADER_SEGMENTED_CONTROL_HEIGHT })]
                : []),
            ]}
          >
            {segments.map((segment) => (
              <SwiftUIText key={segment.key} modifiers={[tag(segment.key)]}>
                {segment.label}
              </SwiftUIText>
            ))}
          </Picker>
        </Host>
      </View>
    );
  }

  return (
    <View
      accessibilityRole='tablist'
      className={`flex flex-row p-1 rounded-xl bg-neutral-900 ${
        compact ? "" : "mx-4"
      }`}
    >
      {segments.map((segment) => {
        const isSelected = segment.key === selected;
        return (
          <TouchableOpacity
            key={segment.key}
            accessibilityRole='tab'
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(segment.key)}
            className={`${compact ? "px-4" : "flex-1"} items-center py-1.5 rounded-lg ${
              isSelected ? "bg-neutral-700" : ""
            }`}
          >
            <Text
              numberOfLines={1}
              className={`text-sm font-semibold ${
                isSelected ? "text-white" : "text-neutral-400"
              }`}
            >
              {segment.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
