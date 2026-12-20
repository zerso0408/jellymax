import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { TextInput, View } from "react-native";

interface Props {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}

/** The rounded search field over a library's lists: audiobooks, music. */
export const LibrarySearchField: React.FC<Props> = ({
  value,
  onChangeText,
  placeholder,
}) => (
  <View className='flex-1 flex-row items-center bg-neutral-900 rounded-xl px-3'>
    <Ionicons name='search' size={16} color='#737373' />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor='#737373'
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
  </View>
);
