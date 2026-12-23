import { Platform, TouchableOpacity, View } from "react-native";
import { Tag } from "@/components/GenreTags";
import type { SearchType } from "@/components/search/searchFilters";
import { SEARCH_TAB_ROW_HEIGHT } from "@/constants/Values";
import { hasSwiftUI } from "@/utils/swiftUI";

// @expo/ui's SwiftUI views exist only where hasSwiftUI holds; a static import
// crashes the route tree on tvOS and on web at module load. Load them lazily.
const { Button, Host, HStack, Spacer, Text } = hasSwiftUI
  ? (require("@expo/ui/swift-ui") as typeof import("@expo/ui/swift-ui"))
  : ({} as typeof import("@expo/ui/swift-ui"));
const { buttonStyle, font, foregroundStyle } = hasSwiftUI
  ? (require("@expo/ui/swift-ui/modifiers") as typeof import("@expo/ui/swift-ui/modifiers"))
  : ({} as typeof import("@expo/ui/swift-ui/modifiers"));

// The prominent glass takes the accent, white: its label is black on it, as
// on Apple's white buttons, or it would be white on white.
const labelModifiers = (selected: boolean) => [
  font({ textStyle: "body" }),
  ...(selected ? [foregroundStyle("#000000")] : []),
];

interface SearchTabButtonsProps {
  searchType: SearchType;
  setSearchType: (type: SearchType) => void;
  t: (key: string) => string;
  /** Only as wide as the buttons, to sit beside something else. */
  fit?: boolean;
}

export const SearchTabButtons: React.FC<SearchTabButtonsProps> = ({
  searchType,
  setSearchType,
  t,
  fit,
}) => {
  if (Platform.OS === "ios" && !Platform.isTV) {
    return (
      <Host
        matchContents={fit}
        style={fit ? undefined : { height: SEARCH_TAB_ROW_HEIGHT, flex: 1 }}
      >
        <HStack spacing={8}>
          <Button
            modifiers={[
              buttonStyle(
                searchType === "Library" ? "glassProminent" : "glass",
              ),
            ]}
            onPress={() => setSearchType("Library")}
          >
            {/* A custom label, as the Discover filter button beside these
                has, so the three are built the same and match in height. */}
            <Text modifiers={labelModifiers(searchType === "Library")}>
              {t("search.library")}
            </Text>
          </Button>
          <Button
            modifiers={[
              buttonStyle(
                searchType === "Discover" ? "glassProminent" : "glass",
              ),
            ]}
            onPress={() => setSearchType("Discover")}
          >
            <Text modifiers={labelModifiers(searchType === "Discover")}>
              {t("search.discover")}
            </Text>
          </Button>
          {fit ? null : <Spacer />}
        </HStack>
      </Host>
    );
  }

  // Android UI
  return (
    <View className='flex flex-row gap-1 mr-1'>
      <TouchableOpacity onPress={() => setSearchType("Library")}>
        <Tag
          text={t("search.library")}
          textClass={searchType === "Library" ? "p-1 text-black" : "p-1"}
          className={searchType === "Library" ? "bg-accent-600" : undefined}
        />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setSearchType("Discover")}>
        <Tag
          text={t("search.discover")}
          textClass={searchType === "Discover" ? "p-1 text-black" : "p-1"}
          className={searchType === "Discover" ? "bg-accent-600" : undefined}
        />
      </TouchableOpacity>
    </View>
  );
};
