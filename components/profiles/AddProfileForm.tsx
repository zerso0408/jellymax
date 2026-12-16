import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/common/Input";
import { Text } from "@/components/common/Text";
import { SaveAccountModal } from "@/components/SaveAccountModal";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useJellyfin } from "@/providers/JellyfinProvider";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { storage } from "@/utils/mmkv";
import { findSavedServer, toProfiles } from "@/utils/profiles";
import {
  type AccountSecurityType,
  getPreviousServers,
} from "@/utils/secureCredentials";

/**
 * Adds a profile: signs in another Jellyfin user of this server and saves it
 * on the device, with the protection picked for it. A kids profile is a user
 * the server admin gave parental controls. The profile signed in until now is
 * saved too, unprotected, when it was not: without that, switching back would
 * need its password.
 */
export const AddProfileForm = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { login, saveCurrentAccount } = useJellyfin();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [askProtection, setAskProtection] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const server = findSavedServer(getPreviousServers(), api?.basePath);

  const add = async (securityType: AccountSecurityType, pinCode?: string) => {
    setAskProtection(false);
    setBusy(true);
    setError(null);
    try {
      const [current] = toProfiles(server?.accounts ?? [], user).filter(
        (profile) => profile.current,
      );
      if (current && !current.saved) {
        await saveCurrentAccount({ serverName: server?.name });
      }
      // As a switch between saved profiles does: nothing of the previous
      // profile's may show in the new one's screens.
      queryClient.clear();
      storage.remove("REACT_QUERY_OFFLINE_CACHE");
      await login(username.trim(), password, server?.name, {
        saveAccount: true,
        securityType,
        pinCode,
      });
      router.replace("/(auth)/(tabs)/(home)");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("login.connection_failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps='handled'
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
        paddingBottom: insets.bottom + 120,
      }}
    >
      <View className='flex flex-col gap-y-3 mt-4'>
        <Text className='text-neutral-400'>
          {t("profiles.add_description")}
        </Text>
        <Text className='text-xs text-neutral-500'>{api?.basePath}</Text>
        <Input
          testID='add-profile-username'
          placeholder={t("login.username_placeholder")}
          value={username}
          onChangeText={setUsername}
          autoCapitalize='none'
          autoCorrect={false}
          textContentType='username'
          maxLength={500}
        />
        <Input
          testID='add-profile-password'
          placeholder={t("login.password_placeholder")}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize='none'
          textContentType='password'
          maxLength={500}
        />
        {error && <Text className='text-red-600'>{error}</Text>}
        <Button
          color='accent'
          loading={busy}
          disabled={busy || !username.trim()}
          onPress={() => setAskProtection(true)}
        >
          {t("profiles.add")}
        </Button>
        <Text className='text-xs text-neutral-500'>
          {t("profiles.kids_hint")}
        </Text>
      </View>

      <SaveAccountModal
        visible={askProtection}
        onClose={() => setAskProtection(false)}
        onSave={(securityType, pinCode) => void add(securityType, pinCode)}
        username={username.trim()}
      />
    </ScrollView>
  );
};
