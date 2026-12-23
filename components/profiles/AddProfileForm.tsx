import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/common/Input";
import { Text } from "@/components/common/Text";
import { QuickConnectCodeModal } from "@/components/login/QuickConnectCodeModal";
import { SaveAccountModal } from "@/components/SaveAccountModal";
import { useAddProfile } from "@/hooks/useAddProfile";
import { useAddProfileByQuickConnect } from "@/hooks/useAddProfileByQuickConnect";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import type { AccountSecurityType } from "@/utils/secureCredentials";

interface Props {
  /** In a dialog, which closes itself; the page goes to the home. */
  onDone?: () => void;
}

/**
 * Adds a profile on the phone, see useAddProfile. A kids profile is a user
 * the server admin gave parental controls.
 */
export const AddProfileForm = ({ onDone }: Props) => {
  // A dialog has the fields' own colour behind them.
  const inputBorder = onDone ? "border border-neutral-700" : "";
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { serverUrl, addProfile } = useAddProfile();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  // Which way in the protection is being picked for.
  const [askProtection, setAskProtection] = useState<
    "password" | "quickConnect" | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = () => {
    if (onDone) onDone();
    else router.replace("/(auth)/(tabs)/(home)");
  };
  const quickConnect = useAddProfileByQuickConnect({
    onAdded: done,
    onError: setError,
  });

  const add = async (securityType: AccountSecurityType, pinCode?: string) => {
    const way = askProtection;
    setAskProtection(null);
    setError(null);
    if (way === "quickConnect") {
      await quickConnect.start(securityType, pinCode);
      return;
    }
    setBusy(true);
    try {
      await addProfile(username, password, securityType, pinCode);
      done();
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
        paddingBottom: insets.bottom + (onDone ? 20 : 120),
      }}
    >
      <View className='flex flex-col gap-y-3 mt-4'>
        <Text className='text-neutral-400'>
          {t("profiles.add_description")}
        </Text>
        <Text className='text-xs text-neutral-500'>{serverUrl}</Text>
        <Input
          extraClassName={inputBorder}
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
          extraClassName={inputBorder}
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
          onPress={() => setAskProtection("password")}
        >
          {t("profiles.add")}
        </Button>
        <Button
          testID='add-profile-quick-connect'
          color='black'
          className='border border-neutral-700'
          loading={quickConnect.starting}
          disabled={busy || quickConnect.starting}
          onPress={() => setAskProtection("quickConnect")}
        >
          {t("login.quick_connect")}
        </Button>
        <Text className='text-xs text-neutral-500'>
          {t("profiles.kids_hint")}
        </Text>
      </View>

      <SaveAccountModal
        visible={askProtection !== null}
        onClose={() => setAskProtection(null)}
        onSave={(securityType, pinCode) => void add(securityType, pinCode)}
        username={
          askProtection === "quickConnect"
            ? t("login.quick_connect")
            : username.trim()
        }
      />
      <QuickConnectCodeModal
        code={quickConnect.code}
        status={quickConnect.status}
        serverName={quickConnect.serverName}
        onNewCode={() => void quickConnect.newCode()}
        onClose={quickConnect.hideCode}
      />
    </ScrollView>
  );
};
