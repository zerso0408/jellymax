import { CommonActions } from "expo-router/react-navigation";
import { useAtomValue } from "jotai";
import { type ReactNode, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import {
  WebSidebarFrame,
  WebSidebarHeading,
  WebSidebarItem,
} from "@/components/common/WebSidebar";
import { useSidebarToggleSpot } from "@/components/navigation/SidebarToggle";
import { ProfileAvatar } from "@/components/profiles/ProfileAvatar";
import { QuickConnect } from "@/components/settings/QuickConnect";
import {
  SettingsSearchField,
  SettingsSearchResults,
} from "@/components/settings/SettingsSearch";
import { SETTINGS_GROUPS } from "@/constants/SettingsSearch";
import {
  WEB_SETTINGS_MAX_WIDTH,
  WEB_SIDEBAR_PAGE_TOP,
} from "@/constants/WebSidebar";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useMenuLinks } from "@/hooks/useMenuLinks";
import { useOpenCustomLink } from "@/hooks/useOpenCustomLink";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSettingsCategories } from "@/hooks/useSettingsCategories";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useSettings } from "@/utils/atoms/settings";
import { useSidebarCollapsed } from "@/utils/atoms/webSidebar";
import {
  type MoreSection,
  type MoreSidebarPlace,
  moreSidebarPlace,
  SETTINGS_OVERVIEW,
  settingsRouteName,
} from "@/utils/moreSidebar";
import { showsWatchlists } from "@/utils/tvTabs";

type StackState = Readonly<{
  index: number;
  routes: readonly { name: string }[];
}>;

/** What the sidebar needs of the stack's own `navigation`. */
export interface MoreNavigation {
  getState: () => StackState;
  dispatch: (action: ReturnType<typeof CommonActions.reset>) => void;
  setOptions?: (options: {
    headerTitle?: string;
    headerBackVisible?: boolean;
  }) => void;
}

/**
 * Shows a page with only its parents under it. The entries are peers: Back
 * goes up from one, never through every page looked at before it. The reset
 * takes the whole state; since expo-router 58 it ignores a partial one.
 */
const openPage = (navigation: MoreNavigation, names: string[]) => {
  const state = navigation.getState();
  navigation.dispatch(
    CommonActions.reset({
      ...state,
      index: names.length - 1,
      // A page that is open already keeps its key, and with it its state.
      routes: names.map(
        (name) => state.routes.find((route) => route.name === name) ?? { name },
      ),
    } as Parameters<typeof CommonActions.reset>[0]),
  );
};

/**
 * The More tab in a browser or desktop window: its menu down the left, or the
 * settings' categories on a page of the settings, and the page beside it.
 * Anywhere else, and on a page that is not the tab's own, the page alone.
 */
export const MoreSidebarFrame: React.FC<{
  routeName: string;
  navigation: MoreNavigation;
  children: ReactNode;
}> = ({ routeName, navigation, children }) => {
  const { hasSidebar, appSidebar } = useSidebarPane();
  // A kids profile gets no settings, so no list of them either.
  const kidsMode = useKidsMode();
  const place = moreSidebarPlace(routeName);
  const showsSidebar =
    hasSidebar && !!place && !(kidsMode && place.sidebar === "settings");

  // Beside the sidebar the header keeps neither a back button nor, on an
  // iPad, a title. Its entries are peers and it leads back itself ("More" on
  // a settings page), so a back button was a second one. On an iPad the tab
  // bar fills the header's middle, so iOS gives a title a row of its own and
  // the page and the sidebar start under it; the sidebar names the page. A
  // window narrowed past the sidebar gets both back.
  const isSidebarPage = !!place;
  // No back button: the corner is the iPad sidebar's menu button's.
  useSidebarToggleSpot(isSidebarPage && showsSidebar);
  const { setOptions } = navigation;
  useLayoutEffect(() => {
    if (!isSidebarPage) return;
    setOptions?.({
      headerBackVisible: !showsSidebar,
      ...(Platform.OS === "ios" && {
        headerTitle: showsSidebar ? "" : undefined,
      }),
    });
  }, [isSidebarPage, showsSidebar, setOptions]);

  if (!showsSidebar || !place) return children;
  // On a wide iPad the app's sidebar holds the More menu; the settings keep
  // their categories beside the page, as Apple's Settings does.
  if (appSidebar && place.sidebar !== "settings") {
    return (
      <View style={{ flex: 1, paddingTop: WEB_SIDEBAR_PAGE_TOP }}>
        {isWide(place) ? children : <ReadableWidth>{children}</ReadableWidth>}
      </View>
    );
  }

  return (
    <WebSidebarFrame
      id={place.sidebar}
      sidebar={
        place.sidebar === "settings" ? (
          <SettingsEntries selected={place.selected} navigation={navigation} />
        ) : (
          <MoreEntries selected={place.selected} navigation={navigation} />
        )
      }
    >
      {/* The pages start right under the header, their first title against it. */}
      <View style={{ flex: 1, paddingTop: WEB_SIDEBAR_PAGE_TOP }}>
        {isWide(place) ? children : <ReadableWidth>{children}</ReadableWidth>}
      </View>
    </WebSidebarFrame>
  );
};

const isWide = (place: MoreSidebarPlace) =>
  place.sidebar === "more" && place.wide;

/**
 * Keeps a page's rows at a width the eye can follow. The pages keep clear of
 * the safe area's right side already, so the room to spare is handed to them
 * as that: the page still scrolls, and shows its scroll bar, at the edge.
 */
const ReadableWidth: React.FC<{ children: ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const { listWidth } = useSidebarPane();
  const spare = Math.max(0, listWidth - WEB_SETTINGS_MAX_WIDTH);
  const value = useMemo(
    () => ({ ...insets, right: insets.right + spare }),
    [insets, spare],
  );
  return (
    <SafeAreaInsetsContext.Provider value={value}>
      {children}
    </SafeAreaInsetsContext.Provider>
  );
};

const MoreEntries: React.FC<{
  selected: MoreSection;
  navigation: MoreNavigation;
}> = ({ selected, navigation }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const kidsMode = useKidsMode();
  const isAdmin = !!user?.Policy?.IsAdministrator;
  const open = (name: string) => openPage(navigation, ["index", name]);

  return (
    <>
      {user?.Id && api?.basePath && (
        <WebSidebarItem
          label={user.Name ?? ""}
          image={
            <ProfileAvatar
              serverUrl={api.basePath}
              userId={user.Id}
              name={user.Name ?? ""}
              primaryImageTag={user.PrimaryImageTag ?? undefined}
              size={20}
            />
          }
          selected={selected === "profile"}
          onPress={() => open("profiles")}
        />
      )}

      <WebSidebarHeading title={t("more.your_media")} />
      <WebSidebarItem
        label={t("tabs.favorites")}
        icon='heart-outline'
        selected={selected === "favorites"}
        onPress={() => openPage(navigation, ["index"])}
      />
      {showsWatchlists(settings) && !kidsMode && (
        <WebSidebarItem
          label={t("watchlists.title")}
          icon='list-outline'
          selected={selected === "watchlist"}
          onPress={() => open("watchlists/index")}
        />
      )}

      {settings?.showCustomMenuLinks && <CustomLinkEntries />}

      {!kidsMode && (
        <>
          <WebSidebarHeading title={t("more.other_devices")} />
          <QuickConnect
            renderTrigger={(openSheet) => (
              <WebSidebarItem
                label={t("home.settings.quick_connect.quick_connect_title")}
                icon='key-outline'
                onPress={openSheet}
              />
            )}
          />
          <WebSidebarItem
            label={t("pairing.pair_with_phone")}
            icon='tv-outline'
            selected={selected === "pairing"}
            onPress={() => open("companion-login")}
          />
          <WebSidebarItem
            label={t("remote.title")}
            icon='phone-portrait-outline'
            selected={selected === "remote"}
            onPress={() => open("remote/index")}
          />

          <WebSidebarHeading />
          {isAdmin && (
            <WebSidebarItem
              label={t("home.sessions.title")}
              icon='play-circle-outline'
              selected={selected === "sessions"}
              onPress={() => open("sessions/index")}
            />
          )}
          {isAdmin && (
            <WebSidebarItem
              label={t("server_admin.title")}
              icon='server-outline'
              selected={selected === "server"}
              onPress={() => open("server/index")}
            />
          )}
          <WebSidebarItem
            label={t("tabs.settings")}
            icon='settings-outline'
            onPress={() => open("settings")}
          />
        </>
      )}
    </>
  );
};

const CustomLinkEntries: React.FC = () => {
  const { t } = useTranslation();
  const { data: links = [] } = useMenuLinks();
  const openLink = useOpenCustomLink();
  if (links.length === 0) return null;
  return (
    <>
      <WebSidebarHeading title={t("tabs.custom_links")} />
      {links.map((link, index) => (
        <WebSidebarItem
          // Names come from a file the admin edits by hand: nothing makes
          // them unique.
          key={`${index}-${link.name}`}
          label={link.name}
          icon='link-outline'
          onPress={() => openLink(link.url)}
        />
      ))}
    </>
  );
};

const SettingsEntries: React.FC<{
  selected: string;
  navigation: MoreNavigation;
}> = ({ selected, navigation }) => {
  const { t } = useTranslation();
  const categories = useSettingsCategories();
  const { appSidebar } = useSidebarPane();
  const collapsed = useSidebarCollapsed();
  const [query, setQuery] = useState("");
  const searches = !collapsed && query.trim().length > 0;
  const open = (route: string) =>
    openPage(navigation, ["index", "settings", settingsRouteName(route)]);

  return (
    <>
      {/* The app's sidebar on an iPad holds the More menu itself. */}
      {!appSidebar && (
        <WebSidebarItem
          label={t("tabs.more")}
          icon='arrow-back-outline'
          onPress={() => openPage(navigation, ["index"])}
        />
      )}
      {!collapsed && <SettingsSearchField value={query} onChange={setQuery} />}
      {searches ? (
        <SettingsSearchResults
          query={query}
          categories={categories}
          onOpen={(category) => open(category.route)}
        />
      ) : (
        <>
          <WebSidebarItem
            label={t("home.settings.overview")}
            icon='options-outline'
            selected={selected === SETTINGS_OVERVIEW}
            onPress={() => openPage(navigation, ["index", "settings"])}
          />
          {SETTINGS_GROUPS.map((group) => {
            const entries = categories.filter(
              (category) => category.group === group.id,
            );
            if (entries.length === 0) return null;
            return [
              <WebSidebarHeading key={group.id} title={t(group.titleKey)} />,
              ...entries.map((category) => (
                <WebSidebarItem
                  key={category.id}
                  testID={`settings-sidebar-${category.id}`}
                  label={t(category.titleKey)}
                  icon={category.icon}
                  iconBackground={category.color}
                  selected={selected === category.id}
                  onPress={() => open(category.route)}
                />
              )),
            ];
          })}
        </>
      )}
    </>
  );
};
