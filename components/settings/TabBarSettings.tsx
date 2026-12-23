import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { Colors } from "@/constants/Colors";
import { useSettings } from "@/utils/atoms/settings";
import { type PhoneTab, shownPhoneTabs } from "@/utils/phoneTabs";
import { showsWatchlists } from "@/utils/tvTabs";

/**
 * Which section, if any, the phone bar shows as a tab of its own beside
 * Home, Library and More. One: the bar holds five with search, see
 * utils/phoneTabs.ts. The web header takes several, each switched on its own.
 * They stay in More either way.
 */
export const TabBarSettings = () => {
  const { t } = useTranslation();
  const { settings, updateSettings } = useSettings();
  const several = Platform.OS === "web";
  const current = shownPhoneTabs(settings);
  // The watchlist is Seerr's; without it there is nothing to put in the bar.
  const watchlistsAvailable = showsWatchlists(settings);

  const choose = (tab: PhoneTab | null) => {
    if (several && tab) {
      const chosen = settings?.phoneTabs ?? [];
      updateSettings({
        phoneTabs: chosen.includes(tab)
          ? chosen.filter((other) => other !== tab)
          : [...chosen, tab],
      });
      return;
    }
    updateSettings({ phoneTabs: tab ? [tab] : [] });
  };

  const check = (selected: boolean) =>
    selected ? (
      <Ionicons name='checkmark' size={20} color={Colors.primary} />
    ) : null;

  return (
    <View>
      <ListGroup
        title={t(
          several
            ? "home.settings.tab_bar.title"
            : "home.settings.tab_bar.extra_tab",
        )}
        description={
          several ? undefined : (
            <Text className='text-[#8E8D91] text-xs'>
              {t("home.settings.tab_bar.hint")}
            </Text>
          )
        }
      >
        {!several && (
          <ListItem
            testID='tab-bar-none'
            title={t("home.settings.tab_bar.none")}
            onPress={() => choose(null)}
          >
            {check(current.length === 0)}
          </ListItem>
        )}
        <ListItem
          testID='tab-bar-favorites'
          icon='heart'
          iconBackground='#FF375F'
          title={t("tabs.favorites")}
          onPress={() => choose("favorites")}
        >
          {check(current.includes("favorites"))}
        </ListItem>
        <ListItem
          testID='tab-bar-watchlists'
          icon='list'
          iconBackground='#FF9F0A'
          title={t("watchlists.title")}
          subtitle={
            watchlistsAvailable
              ? undefined
              : t("home.settings.tab_bar.watchlists_need_seerr")
          }
          disabled={!watchlistsAvailable}
          onPress={() => choose("watchlists")}
        >
          {check(current.includes("watchlists"))}
        </ListItem>
      </ListGroup>
    </View>
  );
};
