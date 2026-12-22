import type React from "react";
import { Platform, View } from "react-native";
import { Text } from "@/components/common/Text";
import { WEB_ACTION_CELL_WIDTH } from "@/constants/HomeLayout";
import { useLargeWindow } from "@/hooks/useLargeWindow";

// Its own file: the watchlist button renders it too, and must not pull in
// the row's download button with its native module.
/**
 * One action under the Play button: its button with a word below it. The
 * actions share the row's width; in a large browser or desktop window each
 * keeps its own, so they stand together beside Play.
 */
export const ItemActionCell: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => {
  const { isLarge } = useLargeWindow();
  const grouped = Platform.OS === "web" && isLarge;

  return (
    <View
      testID='item-action-cell'
      style={[
        { alignItems: "center" },
        grouped ? { width: WEB_ACTION_CELL_WIDTH } : { flex: 1 },
      ]}
    >
      {children}
      <Text className='text-xs text-neutral-400 mt-1.5' numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};
