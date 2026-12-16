import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/common/Text";
import { PasswordEntryModal } from "@/components/PasswordEntryModal";
import { PINEntryModal } from "@/components/PINEntryModal";
import { SaveAccountModal } from "@/components/SaveAccountModal";
import useRouter from "@/hooks/useAppRouter";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useJellyfin } from "@/providers/JellyfinProvider";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { findSavedServer, type Profile, toProfiles } from "@/utils/profiles";
import { getPreviousServers } from "@/utils/secureCredentials";
import { ProfileAvatar } from "./ProfileAvatar";
import { StartProfileSettings } from "./StartProfileSettings";

const AVATAR_SIZE = 104;

/**
 * "Who's watching?": the Jellyfin users saved on this device for the current
 * server, switched to without signing out, behind their PIN or password when
 * they were saved with one. Long press removes a saved profile from the
 * device; the user stays on the server.
 *
 * In kids mode it is the only way out, so only through a protected profile:
 * one with no PIN or password would let the child leave, and nothing can be
 * added or removed. A grown-up profile can be protected from here.
 */
export const ProfilePicker = ({
  modal = false,
}: {
  /**
   * Over the home, as the app launches or from its header: closed when one is
   * picked, or with the close button on the profile used now.
   */
  modal?: boolean;
} = {}) => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const {
    loginWithSavedCredential,
    loginWithPassword,
    removeSavedCredential,
    saveCurrentAccount,
  } = useJellyfin();
  const serverUrl = api?.basePath ?? "";
  const kidsMode = useKidsMode();

  const [server, setServer] = useState(() =>
    findSavedServer(getPreviousServers(), serverUrl),
  );
  // Read again whenever the page shows: a profile added or removed meanwhile.
  useFocusEffect(
    useCallback(() => {
      setServer(findSavedServer(getPreviousServers(), serverUrl));
    }, [serverUrl]),
  );
  const profiles = toProfiles(server?.accounts ?? [], user);

  const [prompt, setPrompt] = useState<Profile | null>(null);
  const [switching, setSwitching] = useState(false);
  const [protecting, setProtecting] = useState(false);
  const current = profiles.find((profile) => profile.current);

  const goHome = () =>
    modal ? router.back() : router.replace("/(auth)/(tabs)/(home)");

  const tellWhy = (error: unknown) => {
    const message =
      error instanceof Error ? error.message : t("server.session_expired");
    const expired = message.includes(t("server.session_expired"));
    Alert.alert(
      expired ? t("server.session_expired") : t("login.connection_failed"),
      expired ? t("server.please_login_again") : message,
    );
  };

  const switchTo = async (sign: () => Promise<void>) => {
    setSwitching(true);
    try {
      await sign();
      goHome();
    } catch (error) {
      tellWhy(error);
    } finally {
      setSwitching(false);
    }
  };

  const open = (profile: Profile) => {
    if (kidsMode && profile.security === "none") {
      Alert.alert(
        t("profiles.kids_mode_locked_title"),
        t("profiles.kids_mode_needs_pin", { name: profile.name }),
      );
      return;
    }
    if (profile.security === "none") {
      void switchTo(() => loginWithSavedCredential(serverUrl, profile.userId));
    } else {
      setPrompt(profile);
    }
  };

  // The signed in user is lost when it is not saved: offered to keep first.
  const pick = (profile: Profile) => {
    if (switching) return;
    if (profile.current) {
      goHome();
      return;
    }
    if (!current || current.saved) {
      open(profile);
      return;
    }
    Alert.alert(
      t("profiles.keep_current_title", { name: current.name }),
      t("profiles.keep_current_description", { name: current.name }),
      [
        { text: t("save_account.cancel_button"), style: "cancel" },
        {
          text: t("profiles.switch_without_saving"),
          style: "destructive",
          onPress: () => open(profile),
        },
        {
          text: t("profiles.keep_and_switch"),
          isPreferred: true,
          onPress: async () => {
            await saveCurrentAccount({ serverName: server?.name });
            open(profile);
          },
        },
      ],
    );
  };

  const remove = (profile: Profile) => {
    if (kidsMode || profile.current || !profile.saved) return;
    Alert.alert(
      t("server.remove_saved_login"),
      t("server.remove_account_description", { username: profile.name }),
      [
        { text: t("save_account.cancel_button"), style: "cancel" },
        {
          text: t("profiles.remove"),
          style: "destructive",
          onPress: async () => {
            await removeSavedCredential(serverUrl, profile.userId);
            setServer(findSavedServer(getPreviousServers(), serverUrl));
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
        paddingTop: modal ? insets.top + 48 : 0,
        paddingBottom: insets.bottom + 120,
      }}
    >
      {modal && (
        <Pressable
          accessibilityRole='button'
          accessibilityLabel={t("profiles.close")}
          onPress={() => router.back()}
          hitSlop={12}
          className='absolute h-10 w-10 items-center justify-center rounded-full bg-neutral-900'
          style={{ top: insets.top + 8, right: insets.right + 16 }}
        >
          <Ionicons name='close' size={22} color='white' />
        </Pressable>
      )}
      <Text className='text-3xl font-bold text-center mt-6 mb-10'>
        {t("profiles.who_is_watching")}
      </Text>
      <View className='flex flex-row flex-wrap justify-center'>
        {profiles.map((profile) => (
          <Pressable
            key={profile.userId}
            accessibilityRole='button'
            accessibilityLabel={profile.name}
            accessibilityState={{
              selected: profile.current,
              busy: switching,
            }}
            accessibilityHint={
              !kidsMode && profile.saved && !profile.current
                ? t("profiles.long_press_to_remove")
                : undefined
            }
            onPress={() => pick(profile)}
            onLongPress={() => remove(profile)}
            className='items-center mb-8'
            style={({ pressed }) => ({
              width: AVATAR_SIZE + 48,
              opacity: pressed || switching ? 0.6 : 1,
            })}
          >
            <ProfileAvatar
              serverUrl={serverUrl}
              userId={profile.userId}
              name={profile.name}
              primaryImageTag={profile.primaryImageTag}
              size={AVATAR_SIZE}
              current={profile.current}
              locked={profile.security !== "none"}
            />
            <Text className='mt-3 text-base font-semibold' numberOfLines={1}>
              {profile.name}
            </Text>
            {profile.current && (
              <Text className='text-xs text-accent-500'>
                {t("profiles.current")}
              </Text>
            )}
          </Pressable>
        ))}
        {!kidsMode && !modal && (
          <Pressable
            accessibilityRole='button'
            accessibilityLabel={t("profiles.add")}
            onPress={() => router.push("/(auth)/(tabs)/(more)/add-profile")}
            className='items-center mb-8'
            style={({ pressed }) => ({
              width: AVATAR_SIZE + 48,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <View
              className='items-center justify-center bg-neutral-900 border border-neutral-700'
              style={{
                width: AVATAR_SIZE,
                height: AVATAR_SIZE,
                borderRadius: AVATAR_SIZE / 2,
              }}
            >
              <Ionicons name='add' size={44} color='#a3a3a3' />
            </View>
            <Text className='mt-3 text-base text-neutral-400'>
              {t("profiles.add")}
            </Text>
          </Pressable>
        )}
      </View>
      {kidsMode ? (
        <View className='items-center mt-2 px-6'>
          <Text className='text-base font-semibold text-accent-500'>
            {t("profiles.kids_mode")}
          </Text>
          <Text className='text-xs text-neutral-500 text-center mt-1'>
            {t("profiles.kids_mode_description")}
          </Text>
        </View>
      ) : modal ? null : (
        <>
          {current && (
            <Pressable
              accessibilityRole='button'
              onPress={() => setProtecting(true)}
              className='flex flex-row items-center justify-center self-center rounded-full bg-neutral-900 px-4 py-2 mb-4'
            >
              <Ionicons
                name={current.security === "none" ? "lock-open" : "lock-closed"}
                size={16}
                color='#a3a3a3'
              />
              <Text className='ml-2 text-sm text-neutral-300'>
                {current.security === "none"
                  ? t("profiles.protect", { name: current.name })
                  : t("profiles.change_protection", { name: current.name })}
              </Text>
            </Pressable>
          )}
          <Text className='text-xs text-neutral-500 text-center mt-2 px-6'>
            {t("profiles.description")}
          </Text>
          <Text className='text-xs text-neutral-500 text-center mt-2 px-6'>
            {t("profiles.protect_hint")}
          </Text>
          <View className='mt-8'>
            <StartProfileSettings serverUrl={serverUrl} profiles={profiles} />
          </View>
        </>
      )}

      <PINEntryModal
        visible={prompt?.security === "pin"}
        onClose={() => setPrompt(null)}
        onSuccess={() => {
          const profile = prompt;
          setPrompt(null);
          if (profile) {
            void switchTo(() =>
              loginWithSavedCredential(serverUrl, profile.userId),
            );
          }
        }}
        serverUrl={serverUrl}
        userId={prompt?.userId ?? ""}
        username={prompt?.name ?? ""}
      />
      <PasswordEntryModal
        visible={prompt?.security === "password"}
        onClose={() => setPrompt(null)}
        onSubmit={async (password) => {
          const profile = prompt;
          if (!profile) return;
          await loginWithPassword(serverUrl, profile.name, password);
          setPrompt(null);
          goHome();
        }}
        username={prompt?.name ?? ""}
      />
      <SaveAccountModal
        visible={protecting}
        onClose={() => setProtecting(false)}
        onSave={async (securityType, pinCode) => {
          setProtecting(false);
          await saveCurrentAccount({
            securityType,
            pinCode,
            serverName: server?.name,
          });
          setServer(findSavedServer(getPreviousServers(), serverUrl));
        }}
        username={current?.name ?? ""}
      />
    </ScrollView>
  );
};
