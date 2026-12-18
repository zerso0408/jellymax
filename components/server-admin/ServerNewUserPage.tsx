import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/Button";
import { Input } from "@/components/common/Input";
import { Text } from "@/components/common/Text";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import useRouter from "@/hooks/useAppRouter";
import { useUserAdmin } from "@/hooks/useServerUsers";

/** Adds a user, then opens them to set what they may do. */
export const ServerNewUserPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { createUser } = useUserAdmin();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    const userId = await createUser(name.trim(), password);
    setBusy(false);
    if (userId) router.replace(`/(auth)/(tabs)/(more)/server/users/${userId}`);
  };

  return (
    <ServerAdminScroll>
      <Input
        placeholder={t("login.username_placeholder")}
        value={name}
        onChangeText={setName}
        autoCapitalize='none'
        autoCorrect={false}
        // Not "username": iOS would offer the administrator's own sign-in.
        textContentType='none'
        maxLength={500}
      />
      <Input
        placeholder={t("server_admin.password_optional")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize='none'
        textContentType='newPassword'
        maxLength={500}
      />
      <Button
        color='accent'
        loading={busy}
        disabled={busy || !name.trim()}
        onPress={() => void add()}
      >
        {t("server_admin.add_user")}
      </Button>
      <Text className='text-xs text-neutral-500'>
        {t("server_admin.add_user_hint")}
      </Text>
    </ServerAdminScroll>
  );
};
