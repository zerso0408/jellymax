import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import type { SavedFilters } from "@/hooks/useSavedFilters";
import type { SavedFilter } from "@/utils/library/savedFilters";
import { useSavedFilterActions } from "./useSavedFilterActions";

/** A saved filter ahead of the others: a tap sets it, another takes it off. */
export const SavedFilterChip: React.FC<{
  filter: SavedFilter;
  saved: SavedFilters;
}> = ({ filter, saved }) => {
  const { edit } = useSavedFilterActions(saved);
  const isActive = saved.active?.id === filter.id;
  return (
    <TouchableOpacity
      testID={`saved-filter-${filter.id}`}
      accessibilityRole='button'
      accessibilityLabel={filter.name}
      accessibilityState={{ selected: isActive }}
      onPress={() => saved.toggle(filter)}
      onLongPress={() => edit(filter)}
      className={`mr-1 px-3 py-1.5 rounded-full flex flex-row items-center border ${
        isActive
          ? "bg-accent-600 border-accent-700"
          : "bg-neutral-900 border-neutral-900"
      }`}
    >
      <Ionicons
        name={isActive ? "bookmark" : "bookmark-outline"}
        size={13}
        color={isActive ? Colors.onPrimary : "white"}
        style={{ marginRight: 4 }}
      />
      <Text
        className={`text-xs font-semibold ${isActive ? "text-black" : "text-neutral-100"}`}
      >
        {filter.name}
      </Text>
    </TouchableOpacity>
  );
};
