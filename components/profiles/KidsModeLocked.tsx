import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button } from "@/components/Button";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";

/**
 * In place of a screen kids mode keeps closed, for a way in the menus do not
 * offer (the intro's settings link, a deep link): what it is, and the way out.
 */
export const KidsModeLocked = () => {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View className='flex-1 items-center justify-center px-8'>
      <Ionicons name='lock-closed' size={48} color={Colors.primary} />
      <Text className='text-2xl font-bold mt-4 text-center'>
        {t("profiles.kids_mode_locked_title")}
      </Text>
      <Text className='text-neutral-400 text-center mt-2 mb-6'>
        {t("profiles.kids_mode_locked_description")}
      </Text>
      <Button
        color='accent'
        onPress={() => router.replace("/(auth)/(tabs)/(more)/profiles")}
      >
        {t("profiles.switch")}
      </Button>
    </View>
  );
};
