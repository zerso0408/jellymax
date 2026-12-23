import { Stack, useSegments } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { SystemBars } from "react-native-edge-to-edge";
import { FloatingSidebarToggle } from "@/components/navigation/SidebarToggle";
import { WebSearchButton } from "@/components/navigation/WebSearchButton";
import { RouteErrorBoundary } from "@/components/RouteErrorBoundary";
import { TabsIndexGate } from "@/components/TabsIndexGate";
import type { TVNavBarTab } from "@/components/tv/TVNavBar";
import { TVNavBar } from "@/components/tv/TVNavBar";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { useAppSidebar } from "@/hooks/useAppSidebar";
import { DesktopShortcuts } from "@/hooks/useDesktopShortcuts";
import { NativeTabContentContext } from "@/hooks/useSafeAreaInsets";
import {
  isAtTabRoot,
  isTabRoute,
  useTVHomeBackHandler,
  useTVTabRootBackHandler,
} from "@/hooks/useTVBackHandler";
import { useSettings } from "@/utils/atoms/settings";
import { PageBehindPlayerContext } from "@/utils/desktop/heldWindow";
import { eventBus } from "@/utils/eventBus";
import { isLargeApple } from "@/utils/largeApple";
import { shownPhoneTabs } from "@/utils/phoneTabs";
import {
  isTVTabGone,
  showsWatchlists,
  type TVTabGroup,
  tvTabGroups,
} from "@/utils/tvTabs";

// Music components are not available on tvOS (TrackPlayer not supported)
const MiniPlayerBar = Platform.isTV
  ? () => null
  : require("@/components/music/MiniPlayerBar").MiniPlayerBar;
const MusicPlaybackEngine = Platform.isTV
  ? () => null
  : require("@/components/music/MusicPlaybackEngine").MusicPlaybackEngine;

// Catches a crash in this layout or a nested one before it reaches the root
// boundary. The fallback replaces the whole navigator, tab bar included, and
// retry remounts it fresh; the session, providers and root layout survive.
export { RouteErrorBoundary as ErrorBoundary };

export const unstable_settings = {
  // Both navigators below open on (home); Expo Router 58 reads the initial
  // route from the layout's anchor rather than an initialRouteName prop.
  anchor: "(home)",
  // A screen that crashes shows the fallback in its own place: the tab bar
  // and the other tabs stay, and retry renders only that screen again.
  // Covered by components/RouteErrorBoundary.test.tsx.
  screenErrorBoundary: RouteErrorBoundary,
};

function TVTabLayout() {
  const { t } = useTranslation();
  const segments = useSegments();
  const router = useRouter();

  const currentTab = segments.find(isTabRoute);
  const atTabRoot = isAtTabRoot(segments);
  const { settings } = useSettings();
  const watchlists = showsWatchlists(settings);

  const tabs: TVNavBarTab[] = useMemo(() => {
    const labels: Record<TVTabGroup, string> = {
      "(home)": t("tabs.home"),
      "(search)": t("tabs.search"),
      "(tv-favorites)": t("tabs.favorites"),
      "(tv-watchlists)": t("watchlists.title"),
      "(libraries)": t("tabs.library"),
      "(tv-settings)": t("tabs.settings"),
    };
    return tvTabGroups(watchlists).map((key) => ({ key, label: labels[key] }));
  }, [t, watchlists]);

  const activeTabKey = currentTab ?? "(home)";

  const handleTabChange = useCallback(
    (key: string) => {
      if (key === currentTab) return;

      if (key === "(home)") eventBus.emit("scrollToTop");
      if (key === "(search)") eventBus.emit("searchTabPressed");

      router.replace(`/(auth)/(tabs)/${key}`);
    },
    [currentTab, router],
  );

  const navigateHome = useCallback(() => {
    router.replace("/(auth)/(tabs)/(home)");
  }, [router]);
  useTVTabRootBackHandler(navigateHome, atTabRoot, currentTab);

  // A settings refresh can take Watchlists out of the bar while it is open;
  // tvOS's native tabs handle that themselves, this JS bar does not.
  const tabGone = isTVTabGone(currentTab, watchlists);
  useEffect(() => {
    if (tabGone) navigateHome();
  }, [tabGone, navigateHome]);

  return (
    <View style={{ flex: 1 }}>
      <SystemBars hidden={false} style='light' />
      <Stack screenOptions={{ headerShown: false, animation: "none" }} />
      <TVNavBar
        tabs={tabs}
        activeTabKey={activeTabKey}
        onTabChange={handleTabChange}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
        }}
      />
    </View>
  );
}

// Keeps the Menu key's interception in step with the route. It reads the
// segments, which change on every navigation, so it is a component of its own
// and the layout above it does not re-render with them.
function TVHomeBackHandler() {
  useTVHomeBackHandler();
  return null;
}

// The app's sidebar frame, loaded only where it shows: it brings in
// Reanimated and, through the sidebar, the download and discovery modules,
// which the layout otherwise reaches only through its screens.
function SidebarFrameSlot({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  // A browser window can be dragged wide at any time: there the frame stays.
  if (!enabled && Platform.OS !== "web")
    return <View style={{ flex: 1 }}>{children}</View>;
  const { AppSidebarFrame } =
    require("@/components/navigation/AppSidebarFrame") as typeof import("@/components/navigation/AppSidebarFrame");
  return <AppSidebarFrame enabled={enabled}>{children}</AppSidebarFrame>;
}

function NativeTabsLayout() {
  const { t } = useTranslation();
  const appSidebar = useAppSidebar();
  const { settings } = useSettings();
  const watchlists = showsWatchlists(settings);
  const phoneTabs = shownPhoneTabs(settings);
  const favoritesTab = phoneTabs.includes("favorites");
  const watchlistsTab = phoneTabs.includes("watchlists");

  // Favorites and watchlists: tabs on TV, and on a phone when the user put
  // them in the bar. One set of triggers, placed per platform below. An
  // array, not a fragment: the bar reads its triggers off its direct
  // children, and a fragment's were never seen.
  // The TV bar keeps every section as a tab (utils/tvTabs.ts). tvOS reports
  // focus coming back to the selected tab as a repeated selection, which pops
  // the tab to its root: a page with nothing to focus yet, such as a
  // watchlist while it loads, sends focus there at once and closed before it
  // showed.
  const extraTabs = [
    <NativeTabs.Trigger
      key='favorites'
      name='(tv-favorites)'
      hidden={!Platform.isTV && !favoritesTab}
      disablePopToTop
    >
      <NativeTabs.Trigger.Label>{t("tabs.favorites")}</NativeTabs.Trigger.Label>
      <NativeTabs.Trigger.Icon
        sf='heart.fill'
        src={require("@/assets/icons/heart.fill.png")}
      />
    </NativeTabs.Trigger>,
    <NativeTabs.Trigger
      key='watchlists'
      name='(tv-watchlists)'
      hidden={Platform.isTV ? !watchlists : !watchlistsTab}
      disablePopToTop
    >
      <NativeTabs.Trigger.Label>
        {t("watchlists.title")}
      </NativeTabs.Trigger.Label>
      <NativeTabs.Trigger.Icon
        sf='list.star'
        src={require("@/assets/icons/list.star.png")}
      />
    </NativeTabs.Trigger>,
  ];

  return (
    // A wide window has the app's sidebar in the tab bar's place: the tabs, the
    // libraries and the More tab's entries in one list down the left. The
    // system's own sidebar holds no libraries nor groups of entries.
    <View style={{ flex: 1 }}>
      <SystemBars hidden={false} style='light' />
      <SidebarFrameSlot enabled={appSidebar}>
        <NativeTabs
          sidebarAdaptable={false}
          hidden={appSidebar}
          backgroundColor='#121212'
          tintColor={Platform.isTV ? undefined : Colors.primary}
          indicatorColor='#392c3b'
        >
          {/* tvOS reports focus coming back to the selected tab as selecting
            it again, which popped a film or series page opened from Home on
            an Up press (as with the extra tabs above). Menu goes back there. */}
          <NativeTabs.Trigger
            name='(home)'
            disablePopToTop={Platform.isTV}
            listeners={{ tabPress: () => eventBus.emit("scrollToTop") }}
          >
            <NativeTabs.Trigger.Label>
              {t("tabs.home")}
            </NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf='house.fill'
              src={require("@/assets/icons/house.fill.png")}
            />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger
            name='(search)'
            // On tvOS the search role turns the tab into a bare magnifier; without
            // it the tab keeps its label, as the TV bar always had.
            // On iPad and Mac the search role turns the tab into a field in the
            // tab bar, and once it is active iOS hides every other tab until the
            // search is cleared; there it is a plain tab whose page has the field.
            role={Platform.isTV || isLargeApple ? undefined : "search"}
            // A search tab that activates its field when selected is left when
            // the field closes: iOS goes back to the previous tab. Without the
            // activation iOS 27 folds the tab into the bar, hence prominent.
            disableAutomaticSearchActivation
            disablePopToTop={Platform.isTV}
            prominent={!Platform.isTV && !isLargeApple}
            listeners={{ tabPress: () => eventBus.emit("searchTabPressed") }}
          >
            <NativeTabs.Trigger.Label>
              {t("tabs.search")}
            </NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf='magnifyingglass'
              src={require("@/assets/icons/magnifyingglass.png")}
            />
          </NativeTabs.Trigger>
          {Platform.isTV && extraTabs}
          {/* tvOS can reselect Library while a row opens, popping its new page back to root.
            See https://docs.expo.dev/router/advanced/native-tabs/#dismiss-behavior. */}
          <NativeTabs.Trigger
            name='(libraries)'
            disablePopToTop={Platform.isTV}
          >
            <NativeTabs.Trigger.Label>
              {t("tabs.library")}
            </NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf='rectangle.stack.fill'
              src={require("@/assets/icons/rectangle.stack.fill.png")}
            />
          </NativeTabs.Trigger>
          {/* On a phone the sections the user put in the bar come after
            Library (utils/phoneTabs.ts); they stay in More as well. */}
          {!Platform.isTV && extraTabs}
          {/* Favorites, watchlists, downloads, custom links, sessions and
            settings: the phone bar keeps four tabs, the rest is in this menu. */}
          <NativeTabs.Trigger
            name='(more)'
            hidden={Platform.isTV}
            testID='more-tab'
          >
            <NativeTabs.Trigger.Label>
              {t("tabs.more")}
            </NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf='ellipsis'
              src={require("@/assets/icons/ellipsis.png")}
            />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger
            name='(tv-settings)'
            hidden={!Platform.isTV}
            disablePopToTop
          >
            <NativeTabs.Trigger.Label>
              {t("tabs.settings")}
            </NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf='gearshape.fill' />
          </NativeTabs.Trigger>
        </NativeTabs>
        {appSidebar && <FloatingSidebarToggle />}
        {appSidebar && Platform.OS === "web" && <WebSearchButton />}
        <MiniPlayerBar />
      </SidebarFrameSlot>
      <MusicPlaybackEngine />
    </View>
  );
}

// Covered by components/TabsIndexGate.test.tsx and components/TabsIndexGate.perf-test.tsx.
export default function TabLayout() {
  const isAndroidTV = Platform.isTV && Platform.OS === "android";
  return (
    <TabsIndexGate>
      <TVHomeBackHandler />
      <DesktopShortcuts />
      {isAndroidTV ? (
        <TVTabLayout />
      ) : (
        <NativeTabContentContext.Provider value>
          <PageBehindPlayerContext.Provider value>
            <NativeTabsLayout />
          </PageBehindPlayerContext.Provider>
        </NativeTabContentContext.Provider>
      )}
    </TabsIndexGate>
  );
}
