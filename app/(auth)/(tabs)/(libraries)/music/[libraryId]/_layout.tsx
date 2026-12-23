import { Stack, useLocalSearchParams } from "expo-router";
import TopTabs from "expo-router/js-top-tabs";
import { useTranslation } from "react-i18next";
import { LibrarySidebarFrame } from "@/components/library/LibrarySidebar";
import { MusicLibraryIdContext } from "@/components/music/MusicLibraryContext";
import { deferredTopTabLayout } from "@/components/navigation/DeferredTopTab";
import { HeaderTabSwitch } from "@/components/navigation/HeaderTabSwitch";
import { Colors } from "@/constants/Colors";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { webHeaderSize } from "@/utils/webHeader";

const TAB_LABEL_FONT_SIZE = 13;
const TAB_ITEM_HORIZONTAL_PADDING = 12;

// Opens on Suggestions. Expo Router 58 dropped initialRouteName; without an
// anchor the tabs open on the first route by name, Albums.
export const unstable_settings = { anchor: "suggestions" };

const Layout = () => {
  const { libraryId } = useLocalSearchParams<{ libraryId: string }>();
  const { t } = useTranslation();
  const { hasSidebar } = useSidebarPane();

  return (
    <>
      <Stack.Screen
        options={{
          title: t("music.title"),
          headerStyle: { ...webHeaderSize, backgroundColor: "black" },
          headerShadowVisible: false,
        }}
      />
      <LibrarySidebarFrame>
        <MusicLibraryIdContext value={libraryId}>
          <TopTabs
            // Beside the sidebar the tabs are the header's glass switch.
            tabBar={
              hasSidebar ? (props) => <HeaderTabSwitch {...props} /> : undefined
            }
            screenLayout={deferredTopTabLayout}
            keyboardDismissMode='none'
            screenOptions={{
              tabBarBounces: true,
              tabBarActiveTintColor: "#FFFFFF",
              tabBarInactiveTintColor: "#9CA3AF",
              tabBarLabelStyle: {
                fontSize: TAB_LABEL_FONT_SIZE,
                fontWeight: "600",
                flexWrap: "nowrap",
              },
              tabBarItemStyle: {
                width: "auto",
                paddingHorizontal: TAB_ITEM_HORIZONTAL_PADDING,
              },
              tabBarStyle: { backgroundColor: "black" },
              animationEnabled: true,
              // Every tab mounted at once: a lazy tab is a placeholder route, and the
              // first press on one landed on the tab after it (topTabs.test.ts).
              lazy: false,
              swipeEnabled: true,
              tabBarIndicatorStyle: { backgroundColor: Colors.primary },
              tabBarScrollEnabled: true,
            }}
          >
            <TopTabs.Screen
              name='suggestions'
              options={{ title: t("music.tabs.suggestions") }}
            />
            <TopTabs.Screen
              name='albums'
              options={{ title: t("music.tabs.albums") }}
            />
            <TopTabs.Screen
              name='artists'
              options={{ title: t("music.tabs.artists") }}
            />
            <TopTabs.Screen
              name='playlists'
              options={{ title: t("music.tabs.playlists") }}
            />
          </TopTabs>
        </MusicLibraryIdContext>
      </LibrarySidebarFrame>
    </>
  );
};

export default Layout;
