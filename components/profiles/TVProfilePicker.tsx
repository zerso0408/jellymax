import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, ScrollView, View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVAddIcon } from "@/components/login/TVAddIcon";
import { TVAddUserForm } from "@/components/login/TVAddUserForm";
import { TVPasswordEntryModal } from "@/components/login/TVPasswordEntryModal";
import { TVPINEntryModal } from "@/components/login/TVPINEntryModal";
import { TVSaveAccountModal } from "@/components/login/TVSaveAccountModal";
import { TVUserIcon } from "@/components/login/TVUserIcon";
import { Colors } from "@/constants/Colors";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { useAddProfile } from "@/hooks/useAddProfile";
import useRouter from "@/hooks/useAppRouter";
import { useProfileSwitcher } from "@/hooks/useProfileSwitcher";
import { scaleSize } from "@/utils/scaleSize";
import type { AccountSecurityType } from "@/utils/secureCredentials";
import { createSubmission } from "@/utils/submission";

/**
 * "Who's watching?" on the TV, over the home or the settings: the profiles of
 * this server as a row of cards, under the rules of useProfileSwitcher. Picked
 * (or the one open now), it closes. Adding signs in another user with the
 * remote's keyboard; Quick Connect stays on the sign in screen, which saves
 * an account by its own flow.
 */
export const TVProfilePicker = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const typography = useScaledTVTypography();
  // Android TV can deliver one select twice: the picker closes once, or the
  // second back pops the screen under it.
  const submission = useRef(createSubmission()).current;
  useEffect(() => {
    submission.show();
    return () => {
      submission.dismiss();
    };
  }, [submission]);
  const close = () => {
    if (submission.dismiss()) router.back();
  };

  const {
    serverUrl,
    server,
    profiles,
    kidsMode,
    switching,
    prompt,
    pick,
    confirmPin,
    submitPassword,
    cancelPrompt,
  } = useProfileSwitcher({ onDone: close });
  const { addProfile } = useAddProfile();

  const [adding, setAdding] = useState(false);
  const [pendingAdd, setPendingAdd] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const [addBusy, setAddBusy] = useState(false);

  const blocked = switching || prompt !== null || pendingAdd !== null;

  const add = async (securityType: AccountSecurityType, pinCode?: string) => {
    const credentials = pendingAdd;
    setPendingAdd(null);
    if (!credentials || !submission.start()) return;
    setAddBusy(true);
    try {
      await addProfile(
        credentials.username,
        credentials.password,
        securityType,
        pinCode,
      );
      if (submission.finish()) close();
    } catch (error) {
      submission.finish();
      Alert.alert(
        t("login.connection_failed"),
        error instanceof Error
          ? error.message
          : t("login.an_unexpected_error_occurred"),
      );
    } finally {
      setAddBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      {adding ? (
        <TVAddUserForm
          serverName={server?.name ?? ""}
          serverAddress={serverUrl}
          alwaysSave
          onLogin={async (username, password) => {
            setPendingAdd({ username, password });
          }}
          onBack={() => setAdding(false)}
          loading={addBusy}
          disabled={pendingAdd !== null}
        />
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingVertical: scaleSize(60),
          }}
          showsVerticalScrollIndicator={false}
        >
          <Text
            style={{
              fontSize: typography.title,
              fontWeight: "bold",
              color: "#FFFFFF",
              textAlign: "center",
              marginBottom: scaleSize(48),
            }}
          >
            {t("profiles.who_is_watching")}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: scaleSize(60),
              paddingVertical: scaleSize(24),
              gap: scaleSize(24),
            }}
            style={{ overflow: "visible", flexGrow: 0 }}
          >
            {profiles.map((profile) => (
              <View key={profile.userId} style={{ alignItems: "center" }}>
                <TVUserIcon
                  username={profile.name}
                  securityType={profile.security}
                  onPress={() => pick(profile)}
                  hasTVPreferredFocus={profile.current}
                  disabled={blocked}
                  serverAddress={serverUrl}
                  userId={profile.userId}
                  primaryImageTag={profile.primaryImageTag}
                />
                <Text
                  style={{
                    fontSize: typography.callout,
                    color: Colors.primary,
                    opacity: profile.current ? 1 : 0,
                  }}
                >
                  {t("profiles.current")}
                </Text>
              </View>
            ))}
            {!kidsMode && (
              <TVAddIcon
                label={t("profiles.add")}
                onPress={() => setAdding(true)}
                disabled={blocked}
              />
            )}
          </ScrollView>
          {kidsMode && (
            <View
              style={{
                alignItems: "center",
                marginTop: scaleSize(32),
                maxWidth: scaleSize(900),
              }}
            >
              <Text
                style={{
                  fontSize: typography.body,
                  fontWeight: "600",
                  color: Colors.primary,
                }}
              >
                {t("profiles.kids_mode")}
              </Text>
              <Text
                style={{
                  fontSize: typography.callout,
                  color: "#9CA3AF",
                  textAlign: "center",
                  marginTop: scaleSize(8),
                }}
              >
                {t("profiles.kids_mode_description")}
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      <TVSaveAccountModal
        visible={pendingAdd !== null}
        onClose={() => setPendingAdd(null)}
        onSave={(securityType, pinCode) => void add(securityType, pinCode)}
        username={pendingAdd?.username ?? ""}
      />
      <TVPINEntryModal
        visible={prompt?.security === "pin"}
        onClose={cancelPrompt}
        onSuccess={confirmPin}
        serverUrl={serverUrl}
        userId={prompt?.userId ?? ""}
        username={prompt?.name ?? ""}
      />
      <TVPasswordEntryModal
        visible={prompt?.security === "password"}
        onClose={cancelPrompt}
        onSubmit={submitPassword}
        username={prompt?.name ?? ""}
      />
    </View>
  );
};
