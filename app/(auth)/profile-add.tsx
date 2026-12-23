import { Ionicons } from "@expo/vector-icons";
import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  HEADER_ICON_SIZE,
  HeaderButton,
} from "@/components/common/HeaderButton";
import { AddProfileForm } from "@/components/profiles/AddProfileForm";
import useRouter from "@/hooks/useAppRouter";

// Over the profile picker, from the home header's profile button: added and
// signed in, both close onto the home of the new profile.
export default function ProfileAddScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <Stack.Screen
        options={{
          title: t("profiles.add"),
          headerRight: () => (
            <HeaderButton
              testID='profile-add-close'
              accessibilityRole='button'
              accessibilityLabel={t("profiles.close")}
              onPress={() => router.back()}
            >
              <Ionicons name='close' size={HEADER_ICON_SIZE} color='white' />
            </HeaderButton>
          ),
        }}
      />
      <AddProfileForm onDone={() => router.dismissAll()} />
    </>
  );
}
