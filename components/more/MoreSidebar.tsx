import { CommonActions } from "expo-router/react-navigation";
import {
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import {
  WebSidebarFrame,
  WebSidebarHeading,
  WebSidebarItem,
} from "@/components/common/WebSidebar";
import { useSidebarToggleSpot } from "@/components/navigation/SidebarToggle";
import {
  SettingsSearchField,
  SettingsSearchResults,
} from "@/components/settings/SettingsSearch";
import { sidebarAndBackOptions } from "@/components/stacks/NestedTabPageStack";
import { SETTINGS_GROUPS } from "@/constants/SettingsSearch";
import {
  WEB_SETTINGS_MAX_WIDTH,
  WEB_SIDEBAR_PAGE_TOP,
} from "@/constants/WebSidebar";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSettingsCategories } from "@/hooks/useSettingsCategories";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import {
  isMoreSubpage,
  type MoreSidebarPlace,
  moreSidebarPlace,
  ownsMoreHeaderTitle,
  SETTINGS_OVERVIEW,
  settingsRouteName,
} from "@/utils/moreSidebar";
import { hideBackOptions, showBackOptions } from "@/utils/webHeader";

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
    headerLeft?: (() => ReactNode) | undefined;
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
 * A page of the More tab beside the app's sidebar, which holds the tab's menu;
 * a page of the settings has their categories down its left. Anywhere else,
 * and on a page that is not the tab's own, the page alone.
 */
export const MoreSidebarFrame: React.FC<{
  routeName: string;
  navigation: MoreNavigation;
  children: ReactNode;
}> = ({ routeName, navigation, children }) => {
  const { t } = useTranslation();
  const { hasSidebar } = useSidebarPane();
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
  // A page under a section's own one keeps its back button, behind the
  // iPad's ☰ as on every other page opened from another.
  const subpage = isMoreSubpage(routeName);
  // No back button: the corner is the iPad sidebar's menu button's.
  useSidebarToggleSpot(isSidebarPage && showsSidebar && !subpage);
  const { setOptions } = navigation;
  const blankedTitle = useRef(false);
  useLayoutEffect(() => {
    if (!isSidebarPage) return;
    setOptions?.({
      ...(showsSidebar && !subpage ? hideBackOptions : showBackOptions),
      ...(subpage &&
        (sidebarAndBackOptions as {
          headerLeft?: () => ReactNode;
          headerBackVisible?: boolean;
        })),
      // The tab's first page shows the favorites beside the sidebar.
      ...(Platform.OS === "web" &&
        routeName === "index" && {
          headerTitle: t(showsSidebar ? "tabs.favorites" : "tabs.more"),
        }),
      // A page under a section's own keeps the title it sets ("Series").
      // Only a title this frame blanked is given back: an undefined one wipes
      // the layout's, and the header names the route ("index" on More).
      ...(Platform.OS === "ios" &&
        !subpage &&
        !ownsMoreHeaderTitle(routeName) &&
        (showsSidebar || blankedTitle.current) && {
          headerTitle: showsSidebar ? "" : undefined,
        }),
    });
    blankedTitle.current = Platform.OS === "ios" && !subpage && showsSidebar;
  }, [isSidebarPage, showsSidebar, subpage, setOptions, routeName, t]);

  if (!showsSidebar || !place) return children;
  // The app's sidebar holds the More menu; the settings keep
  // their categories beside the page, as Apple's Settings does.
  if (place.sidebar !== "settings") {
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
        <SettingsEntries selected={place.selected} navigation={navigation} />
      }
    >
      {/* The pages start right under the header, their first title against it. */}
      <View style={{ flex: 1, paddingTop: WEB_SIDEBAR_PAGE_TOP }}>
        <ReadableWidth>{children}</ReadableWidth>
      </View>
    </WebSidebarFrame>
  );
};

const isWide = (place: MoreSidebarPlace) =>
  place.sidebar === "more" && place.wide;

/**
 * Keeps a page's rows at a width the eye can follow. The pages keep clear of
 * the safe area's sides already, so the room to spare is handed to them as
 * that, half each side: all on the right, the rows stood off to the left of
 * a wide page. The page still scrolls, and shows its scroll bar, at the edge.
 */
const ReadableWidth: React.FC<{ children: ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const { listWidth } = useSidebarPane();
  const spare = Math.max(0, listWidth - WEB_SETTINGS_MAX_WIDTH);
  const value = useMemo(
    () => ({
      ...insets,
      left: insets.left + spare / 2,
      right: insets.right + spare / 2,
    }),
    [insets, spare],
  );
  return (
    <SafeAreaInsetsContext.Provider value={value}>
      {children}
    </SafeAreaInsetsContext.Provider>
  );
};

const SettingsEntries: React.FC<{
  selected: string;
  navigation: MoreNavigation;
}> = ({ selected, navigation }) => {
  const { t } = useTranslation();
  const categories = useSettingsCategories();
  const [query, setQuery] = useState("");
  const searches = query.trim().length > 0;
  const open = (route: string) =>
    openPage(navigation, ["index", "settings", settingsRouteName(route)]);

  return (
    <>
      <SettingsSearchField value={query} onChange={setQuery} />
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
