import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/common/Text";
import { PasswordEntryModal } from "@/components/PasswordEntryModal";
import { PINEntryModal } from "@/components/PINEntryModal";
import { SaveAccountModal } from "@/components/SaveAccountModal";
import { PROFILE_ADD_ROUTE } from "@/constants/Profiles";
import useRouter from "@/hooks/useAppRouter";
import { useProfileSwitcher } from "@/hooks/useProfileSwitcher";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useWindowChromeInsets } from "@/hooks/useWindowChromeInsets";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { AddProfileDialog } from "./AddProfileDialog";
import { ProfileAvatar } from "./ProfileAvatar";
import { StartProfileSettings } from "./StartProfileSettings";

const AVATAR_SIZE = 104;

/**
 * "Who's watching?" on the phone: the Jellyfin users saved on this device for
 * the current server, switched to without signing out (the rules are in
 * useProfileSwitcher). Long press removes a saved profile from the device;
 * the user stays on the server. In kids mode nothing can be added, and a
 * grown-up profile can be protected from here.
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
  const chrome = useWindowChromeInsets();
  const { showModal, hideModal } = useGlobalModal();
  const [protecting, setProtecting] = useState(false);
  const {
    serverUrl,
    profiles,
    current,
    kidsMode,
    switching,
    prompt,
    pick,
    remove,
    confirmPin,
    submitPassword,
    cancelPrompt,
    protectCurrent,
  } = useProfileSwitcher({
    onDone: () =>
      modal ? router.back() : router.replace("/(auth)/(tabs)/(home)"),
  });

  // Over the home the picker covers the tabs' page for it: a dialog goes on
  // top in a browser, a sheet of its own on a device.
  const canAdd = !kidsMode;
  const add = () => {
    if (!modal) {
      router.push("/(auth)/(tabs)/(more)/add-profile");
      return;
    }
    if (Platform.OS !== "web") {
      router.push(PROFILE_ADD_ROUTE);
      return;
    }
    showModal(
      <AddProfileDialog
        onClose={hideModal}
        onDone={() => {
          hideModal();
          router.back();
        }}
      />,
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingLeft: insets.left + 16,
        paddingRight: insets.right + 16,
        paddingTop: modal ? insets.top + chrome.top + 48 : 0,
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
          style={{
            top: insets.top + chrome.top + 8,
            right: insets.right + 16,
          }}
        >
          <Ionicons name='close' size={22} color='white' />
        </Pressable>
      )}
      <Text className='text-3xl font-bold text-center mt-6 mb-10'>
        {t("profiles.who_is_watching")}
      </Text>
      {/* Not a style function: beside a className it is dropped on web, and
          the profiles stood against each other. */}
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
            className='items-center mb-8 active:opacity-60'
            style={[{ width: AVATAR_SIZE + 48 }, switching && { opacity: 0.6 }]}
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
        {canAdd && (
          <Pressable
            accessibilityRole='button'
            accessibilityLabel={t("profiles.add")}
            onPress={add}
            className='items-center mb-8 active:opacity-60'
            style={{ width: AVATAR_SIZE + 48 }}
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
        onClose={cancelPrompt}
        onSuccess={confirmPin}
        serverUrl={serverUrl}
        userId={prompt?.userId ?? ""}
        username={prompt?.name ?? ""}
      />
      <PasswordEntryModal
        visible={prompt?.security === "password"}
        onClose={cancelPrompt}
        onSubmit={submitPassword}
        username={prompt?.name ?? ""}
      />
      <SaveAccountModal
        visible={protecting}
        onClose={() => setProtecting(false)}
        onSave={async (securityType, pinCode) => {
          setProtecting(false);
          await protectCurrent(securityType, pinCode);
        }}
        username={current?.name ?? ""}
      />
    </ScrollView>
  );
};
