import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { TextInput, View } from "react-native";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";

interface Props {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}

/** Height of the field, a pill like the search page's on Liquid Glass. */
const FIELD_HEIGHT = 40;

/** The rounded search field over a library's lists: audiobooks, music. */
export const LibrarySearchField: React.FC<Props> = ({
  value,
  onChangeText,
  placeholder,
}) => {
  const input = (
    <>
      <Ionicons
        name='search'
        size={16}
        color={hasLiquidGlass ? "rgba(255,255,255,0.7)" : "#737373"}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={
          hasLiquidGlass ? "rgba(255,255,255,0.55)" : "#737373"
        }
        autoCorrect={false}
        clearButtonMode='while-editing'
        returnKeyType='search'
        style={{
          flex: 1,
          color: "white",
          paddingVertical: 9,
          marginLeft: 8,
        }}
      />
    </>
  );
  // iOS 26: the glass pill of the search page and the chips.
  if (hasLiquidGlass)
    return (
      <GlassSurface
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          height: FIELD_HEIGHT,
          borderRadius: FIELD_HEIGHT / 2,
          paddingHorizontal: 14,
        }}
      >
        {input}
      </GlassSurface>
    );
  return (
    <View className='flex-1 flex-row items-center bg-neutral-900 rounded-xl px-3'>
      {input}
    </View>
  );
};
