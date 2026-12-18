import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { CustomLinksGroup } from "@/components/more/CustomLinksGroup";
import { ProfileHeaderCard } from "@/components/settings/ProfileHeaderCard";
import { QuickConnect } from "@/components/settings/QuickConnect";
import useRouter from "@/hooks/useAppRouter";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { userAtom } from "@/providers/JellyfinProvider";
import { useSettings } from "@/utils/atoms/settings";
import { showsWatchlists } from "@/utils/tvTabs";

/**
 * The More tab on a phone: what does not fit in the tab bar, as a grouped
 * list. Spec: components/more/MoreMenu.test.tsx.
 */
export const MoreMenu: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const user = useAtomValue(userAtom);
  // Kids mode: settings (and sign out with them) are for grown-up profiles.
  const kidsMode = useKidsMode();

  // The Seerr watchlist; a kids profile has no Seerr (useSeerr).
  const showWatchlists = showsWatchlists(settings) && !kidsMode;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <View
        className='p-4 flex flex-col gap-y-4'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        <ProfileHeaderCard />

        <ListGroup title={t("more.your_media")}>
          <ListItem
            icon='heart'
            title={t("tabs.favorites")}
            showArrow
            onPress={() => router.push("/(auth)/(tabs)/(more)/favorites")}
          />
          {showWatchlists && (
            <ListItem
              icon='list'
              title={t("watchlists.title")}
              showArrow
              onPress={() => router.push("/(auth)/(tabs)/(more)/watchlists")}
            />
          )}
        </ListGroup>

        {settings?.showCustomMenuLinks && <CustomLinksGroup />}

        {/* Signing in another device: Quick Connect for a code, the TV pairing for this
            phone's sign in. Not for a kids profile, which signs nothing in. */}
        {!kidsMode && (
          <QuickConnect
            title={t("more.other_devices")}
            icon='key'
            extraRows={
              <ListItem
                icon='tv'
                title={t("pairing.pair_with_phone")}
                showArrow
                onPress={() =>
                  router.push("/(auth)/(tabs)/(more)/companion-login")
                }
              />
            }
          />
        )}

        {!kidsMode && (
          <ListGroup>
            <ListItem
              icon='phone-portrait'
              title={t("remote.title")}
              showArrow
              onPress={() => router.push("/(auth)/(tabs)/(more)/remote")}
            />
            {user?.Policy?.IsAdministrator && (
              <ListItem
                icon='play-circle'
                title={t("home.sessions.title")}
                showArrow
                onPress={() => router.push("/(auth)/(tabs)/(more)/sessions")}
              />
            )}
            {user?.Policy?.IsAdministrator && (
              <ListItem
                icon='server'
                title={t("server_admin.title")}
                showArrow
                onPress={() => router.push("/(auth)/(tabs)/(more)/server")}
              />
            )}
            <ListItem
              icon='settings'
              title={t("tabs.settings")}
              showArrow
              onPress={() => router.push("/(auth)/(tabs)/(more)/settings")}
            />
          </ListGroup>
        )}
      </View>
    </ScrollView>
  );
};
