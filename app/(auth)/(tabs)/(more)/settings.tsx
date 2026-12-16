import { useNavigation } from "expo-router";
import { t } from "i18next";
import { useAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { HeaderButton } from "@/components/common/HeaderButton";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { KidsModeLocked } from "@/components/profiles/KidsModeLocked";
import { AppLanguageSelector } from "@/components/settings/AppLanguageSelector";
import { ProfileHeaderCard } from "@/components/settings/ProfileHeaderCard";
import { SettingsInfoGroup } from "@/components/settings/SettingsInfoGroup";
import {
  SettingsSearchField,
  SettingsSearchResults,
} from "@/components/settings/SettingsSearch";
import { StorageSettings } from "@/components/settings/StorageSettings";
import { SETTINGS_CATEGORIES } from "@/constants/SettingsSearch";
import useRouter from "@/hooks/useAppRouter";
import { useHomeScreenSections } from "@/hooks/useHomeScreenSections";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useMyNotifications } from "@/hooks/useMyNotifications";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useJellyfin, userAtom } from "@/providers/JellyfinProvider";
import { useSyncPlay } from "@/providers/SyncPlayProvider";
import { useSettings } from "@/utils/atoms/settings";

// TV-specific settings component
const SettingsTV = Platform.isTV ? require("./settings.tv").default : null;

// Mobile settings component
function SettingsMobile() {
  const router = useRouter();
  const { available: syncPlayAvailable } = useSyncPlay();
  const { settings, updateSettings } = useSettings();
  // The home screen editor is for servers with Home Screen Sections only.
  const homeScreenSections = useHomeScreenSections();
  const insets = useSafeAreaInsets();
  const { supported: notificationsSupported, mine: notifications } =
    useMyNotifications();
  const [_user] = useAtom(userAtom);
  const { logout } = useJellyfin();

  const [query, setQuery] = useState("");
  // The screens this server and device offer: notifications need the plugin's answer, the
  // home screen editor Home Screen Sections, and audiobooks a phone.
  const categories = useMemo(
    () =>
      SETTINGS_CATEGORIES.filter((category) => {
        if (category.id === "notifications")
          return notificationsSupported && notifications !== undefined;
        if (category.id === "home-screen")
          return homeScreenSections.sections !== null;
        if (category.id === "audiobooks") return !Platform.isTV;
        return true;
      }),
    [notificationsSupported, notifications, homeScreenSections.sections],
  );

  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          variant='text'
          onPress={() => {
            logout();
          }}
        >
          <Text className='text-red-600'>
            {t("home.settings.log_out_button")}
          </Text>
        </HeaderButton>
      ),
    });
  }, []);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <View
        className='p-4 flex flex-col'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        <View className='mb-4'>
          <ProfileHeaderCard />
        </View>

        <SettingsSearchField value={query} onChange={setQuery} />

        {query.trim().length > 0 ? (
          <SettingsSearchResults query={query} categories={categories} />
        ) : (
          <>
            <View className='mb-4'>
              <ListGroup
                description={
                  <Text className='text-[#8E8D91] text-xs'>
                    {t("home.settings.categories.synced_hint")}
                  </Text>
                }
              >
                {categories.map((category) => (
                  <ListItem
                    key={category.id}
                    testID={`settings-category-${category.id}`}
                    icon={category.icon}
                    iconBackground={category.color}
                    title={t(category.titleKey)}
                    showArrow
                    onPress={() => router.push(category.route as never)}
                  />
                ))}
              </ListGroup>
            </View>

            {syncPlayAvailable && (
              <View className='mb-4'>
                <ListGroup title={t("syncplay.title")}>
                  <ListItem
                    title={t("syncplay.ignore_wait")}
                    subtitle={t("syncplay.ignore_wait_setting_hint")}
                  >
                    <SettingSwitch
                      testID='syncplay-settings-ignore-wait'
                      accessibilityLabel={t("syncplay.ignore_wait")}
                      value={settings.syncPlayIgnoreWait}
                      onValueChange={(value) =>
                        updateSettings({ syncPlayIgnoreWait: value })
                      }
                    />
                  </ListItem>
                </ListGroup>
              </View>
            )}

            <View className='mb-4'>
              <AppLanguageSelector />
            </View>

            <StorageSettings />

            <View className='mt-4'>
              <SettingsInfoGroup />
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

export default function SettingsScreen() {
  const kidsMode = useKidsMode();
  // Use TV settings component on TV platforms
  if (Platform.isTV && SettingsTV) {
    return <SettingsTV />;
  }
  // Sign out is in here too: a kids profile leaves only through the picker.
  if (kidsMode) return <KidsModeLocked />;

  return <SettingsMobile />;
}
