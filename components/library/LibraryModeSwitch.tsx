import { Platform, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";

// @expo/ui's SwiftUI native module (ExpoUI) does not exist in tvOS builds,
// so it loads lazily and only off TV.
const {
  Host,
  Picker,
  Text: SwiftUIText,
} = Platform.isTV
  ? ({} as typeof import("@expo/ui/swift-ui"))
  : require("@expo/ui/swift-ui");
const { pickerStyle, tag } = Platform.isTV
  ? ({} as typeof import("@expo/ui/swift-ui/modifiers"))
  : require("@expo/ui/swift-ui/modifiers");

/**
 * The height the system gives a segmented control. A Host cannot size itself
 * to its content, so it is told.
 */
const SEGMENTED_CONTROL_HEIGHT = 36;

export interface LibraryModeSegment<K extends string> {
  key: K;
  label: string;
}

interface Props<K extends string> {
  segments: LibraryModeSegment<K>[];
  selected: K;
  onSelect: (key: K) => void;
}

/**
 * The phone's switch between a library's overview and its full list: the
 * system's segmented control on iOS, the app's own on Android.
 */
export const LibraryModeSwitch = <K extends string>({
  segments,
  selected,
  onSelect,
}: Props<K>) => {
  if (Platform.OS === "ios" && !Platform.isTV) {
    return (
      <View className='mx-4'>
        {/* Scrolled under the transparent header, SwiftUI would move the
            control down by the safe area and leave it there. */}
        <Host style={{ height: SEGMENTED_CONTROL_HEIGHT }} ignoreSafeArea='all'>
          <Picker
            selection={selected}
            onSelectionChange={onSelect}
            modifiers={[pickerStyle("segmented")]}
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
      className='flex flex-row mx-4 p-1 rounded-xl bg-neutral-900'
    >
      {segments.map((segment) => {
        const isSelected = segment.key === selected;
        return (
          <TouchableOpacity
            key={segment.key}
            accessibilityRole='tab'
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(segment.key)}
            className={`flex-1 items-center py-1.5 rounded-lg ${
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
