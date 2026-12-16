import type React from "react";
import { View } from "react-native";
import { Text } from "@/components/common/Text";

// Its own file: the watchlist button renders it too, and must not pull in
// the row's download button with its native module.
/** One action under the Play button: its button with a word below it. */
export const ItemActionCell: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <View className='flex-1 items-center'>
    {children}
    <Text className='text-xs text-neutral-400 mt-1.5' numberOfLines={1}>
      {label}
    </Text>
  </View>
);
