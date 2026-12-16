import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVButton } from "@/components/tv/TVButton";
import { Colors } from "@/constants/Colors";
import { PROFILE_SELECT_ROUTE } from "@/constants/Profiles";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { scaleSize } from "@/utils/scaleSize";

/**
 * The TV settings tab in kids mode: locked, with the way out. The tab stays,
 * as the profiles are reached from it. A tab root, so it takes no focus on
 * mount: the user comes down from the tab bar.
 */
export const TVKidsModeLocked = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const typography = useScaledTVTypography();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: scaleSize(60),
      }}
    >
      <Ionicons
        name='lock-closed'
        size={scaleSize(64)}
        color={Colors.primary}
      />
      <Text
        style={{
          fontSize: typography.title,
          fontWeight: "bold",
          color: "#FFFFFF",
          marginTop: scaleSize(24),
          textAlign: "center",
        }}
      >
        {t("profiles.kids_mode_locked_title")}
      </Text>
      <Text
        style={{
          fontSize: typography.body,
          color: "#9CA3AF",
          marginTop: scaleSize(12),
          marginBottom: scaleSize(40),
          textAlign: "center",
          maxWidth: scaleSize(900),
        }}
      >
        {t("profiles.kids_mode_locked_description")}
      </Text>
      <TVButton
        variant='primary'
        onPress={() => router.push(PROFILE_SELECT_ROUTE)}
      >
        <Text
          style={{
            fontSize: typography.callout,
            fontWeight: "bold",
            color: "#000000",
          }}
        >
          {t("profiles.switch")}
        </Text>
      </TVButton>
    </View>
  );
};
