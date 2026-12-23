import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import {
  LIBRARY_TAB_LABEL_KEYS,
  type LibraryTab,
} from "@/utils/library/libraryTabs";

/**
 * A library's collections or playlists, as a chip at the start of the filter
 * row rather than a second segmented control under the libraries'. Picked,
 * it says so with a cross, and a tap goes back to the library's own items.
 */
export const LibraryTabChip: React.FC<{
  tab: Exclude<LibraryTab, "items">;
  selected: boolean;
  onSelect: (tab: LibraryTab) => void;
}> = ({ tab, selected, onSelect }) => {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      testID={`library-tab-chip-${tab}`}
      accessibilityRole='tab'
      accessibilityState={{ selected }}
      onPress={() => onSelect(selected ? "items" : tab)}
      className='mr-1'
    >
      <View
        className={`px-3 py-1.5 rounded-full flex flex-row items-center ${
          selected
            ? "bg-accent-600 border border-accent-700"
            : "bg-neutral-900 border border-neutral-900"
        }`}
      >
        <Text
          className={`text-xs font-semibold ${
            selected ? "text-black" : "text-neutral-100"
          }`}
        >
          {t(LIBRARY_TAB_LABEL_KEYS[tab])}
        </Text>
        {selected ? (
          <Ionicons
            name='close'
            size={14}
            color={Colors.onPrimary}
            style={{ marginLeft: 4 }}
          />
        ) : null}
      </View>
    </TouchableOpacity>
  );
};
