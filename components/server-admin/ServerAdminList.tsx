import { FlatList, type FlatListProps, Platform } from "react-native";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

/** ServerAdminScroll for a list too long to draw at once. */
export function ServerAdminList<T>(props: FlatListProps<T>) {
  const insets = useSafeAreaInsets();

  return (
    <FlatList
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        gap: 8,
        paddingTop: Platform.OS === "android" ? 10 : 0,
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
        paddingBottom: insets.bottom + 20,
      }}
      {...props}
    />
  );
}
