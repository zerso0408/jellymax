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
import {
  SETTINGS_CATEGORIES,
  SETTINGS_GROUPS,
} from "@/constants/SettingsSearch";
import useRouter from "@/hooks/useAppRouter";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useMyNotifications } from "@/hooks/useMyNotifications";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useJellyfin, userAtom } from "@/providers/JellyfinProvider";
import { useSyncPlay } from "@/providers/SyncPlayProvider";
import { useSettings } from "@/utils/atoms/settings";
import { downloadsSupported } from "@/utils/downloadsSupported";

// TV-specific settings component
const SettingsTV = Platform.isTV ? require("./settings.tv").default : null;

// Mobile settings component
function SettingsMobile() {
  const router = useRouter();
  const { available: syncPlayAvailable } = useSyncPlay();
  const { settings, updateSettings } = useSettings();
  const insets = useSafeAreaInsets();
  const { supported: notificationsSupported, mine: notifications } =
    useMyNotifications();
  const [_user] = useAtom(userAtom);
  const { logout } = useJellyfin();

  const [query, setQuery] = useState("");
  // The screens this server and device offer: notifications need the plugin's answer, and
  // audiobooks and books a phone. Home screen is always there: its rows editor needs Home Screen
  // Sections, its display settings do not.
  const categories = useMemo(
    () =>
      SETTINGS_CATEGORIES.filter((category) => {
        // Push needs a device token, which a browser tab never gets.
        if (category.id === "notifications")
          return (
            Platform.OS !== "web" &&
            notificationsSupported &&
            notifications !== undefined
          );
        if (category.id === "audiobooks" || category.id === "books")
          return !Platform.isTV;
        if (category.id === "downloads") return downloadsSupported;
        return true;
      }),
    [notificationsSupported, notifications],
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
            {SETTINGS_GROUPS.map((group) => {
              const rows = categories
                .filter((category) => category.group === group.id)
                .map((category) => (
                  <ListItem
                    key={category.id}
                    testID={`settings-category-${category.id}`}
                    icon={category.icon}
                    iconBackground={category.color}
                    title={t(category.titleKey)}
                    showArrow
                    onPress={() => router.push(category.route as never)}
                  />
                ));
              // Each group's own rows that open no screen of their own.
              if (group.id === "general") {
                rows.push(<AppLanguageSelector key='language' />);
              }
              if (group.id === "playback" && syncPlayAvailable) {
                rows.push(
                  <ListItem
                    key='syncplay'
                    icon='people'
                    iconBackground='#30D158'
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
                  </ListItem>,
                );
              }
              if (group.id === "system") {
                // The storage bar is no row: it stands under the heading, over
                // the group's rows.
                return (
                  <View
                    key={group.id}
                    className='mb-6'
                    testID={`settings-group-${group.id}`}
                  >
                    <Text className='ml-4 mb-1 uppercase text-[#8E8D91] text-xs'>
                      {t(group.titleKey)}
                    </Text>
                    {downloadsSupported && (
                      <View className='mb-3 px-1'>
                        <StorageSettings />
                      </View>
                    )}
                    <ListGroup>{rows}</ListGroup>
                  </View>
                );
              }
              if (rows.length === 0) return null;
              return (
                <View key={group.id} className='mb-6'>
                  <ListGroup
                    testID={`settings-group-${group.id}`}
                    title={t(group.titleKey)}
                    description={
                      group.id === "general" ? (
                        <Text className='text-[#8E8D91] text-xs'>
                          {t("home.settings.categories.synced_hint")}
                        </Text>
                      ) : undefined
                    }
                  >
                    {rows}
                  </ListGroup>
                </View>
              );
            })}

            <SettingsInfoGroup />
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
