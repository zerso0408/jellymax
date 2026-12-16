import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { HeaderButton } from "@/components/common/HeaderButton";
import { PROFILE_SELECT_ROUTE } from "@/constants/Profiles";
import useRouter from "@/hooks/useAppRouter";

import { apiAtom, userAtom } from "@/utils/atoms/api";
import { ProfileAvatar } from "./ProfileAvatar";

/** The profile signed in now, in the home header: opens the picker over it. */
export const ProfileHeaderButton = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  if (!api?.basePath || !user?.Id) return null;

  return (
    <HeaderButton
      testID='profile-switch'
      accessibilityRole='button'
      accessibilityLabel={t("profiles.switch")}
      accessibilityValue={{ text: user.Name ?? "" }}
      onPress={() => router.push(PROFILE_SELECT_ROUTE)}
    >
      <ProfileAvatar
        serverUrl={api.basePath}
        userId={user.Id}
        name={user.Name ?? ""}
        primaryImageTag={user.PrimaryImageTag ?? undefined}
        size={28}
      />
    </HeaderButton>
  );
};
