import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Text } from "./Text";

interface Props {
  title: string;
  onClose: () => void;
  /** Buttons before the one that closes it. */
  children?: ReactNode;
}

/** The first row of a dialog: what it is, and the way out. */
export const WebDialogHeader: React.FC<Props> = ({
  title,
  onClose,
  children,
}) => {
  const { t } = useTranslation();
  return (
    <View className='flex flex-row items-center px-4 pb-2'>
      <Text className='flex-1 text-xl font-bold'>{title}</Text>
      {children}
      <TouchableOpacity
        testID='dialog-close'
        accessibilityRole='button'
        accessibilityLabel={t("common.close")}
        onPress={onClose}
        className='p-2 -mr-2'
      >
        <Ionicons name='close' size={22} color='white' />
      </TouchableOpacity>
    </View>
  );
};
