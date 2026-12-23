import { Stack, useLocalSearchParams } from "expo-router";
import TopTabs from "expo-router/js-top-tabs";
import { useTranslation } from "react-i18next";
import { AudiobookLibraryIdContext } from "@/components/audiobooks/AudiobookLibraryContext";
import { LibrarySidebarFrame } from "@/components/library/LibrarySidebar";
import { deferredTopTabLayout } from "@/components/navigation/DeferredTopTab";
import { HeaderTabSwitch } from "@/components/navigation/HeaderTabSwitch";
import { Colors } from "@/constants/Colors";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { webHeaderSize } from "@/utils/webHeader";

const TAB_LABEL_FONT_SIZE = 13;
const TAB_ITEM_HORIZONTAL_PADDING = 12;

// Opens on Listen now. Expo Router 58 dropped initialRouteName; without an
// anchor the tabs open on the first route by name.
export const unstable_settings = { anchor: "listen" };

const Layout = () => {
  const { libraryId } = useLocalSearchParams<{ libraryId: string }>();
  const { t } = useTranslation();
  const { hasSidebar } = useSidebarPane();

  return (
    <>
      <Stack.Screen
        options={{
          title: t("audiobooks.title"),
          headerStyle: { ...webHeaderSize, backgroundColor: "black" },
          headerShadowVisible: false,
        }}
      />
      <LibrarySidebarFrame>
        <AudiobookLibraryIdContext value={libraryId}>
          <TopTabs
            // Beside the sidebar the tabs are the header's glass switch.
            tabBar={
              hasSidebar ? (props) => <HeaderTabSwitch {...props} /> : undefined
            }
            screenLayout={deferredTopTabLayout}
            keyboardDismissMode='on-drag'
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
              name='listen'
              options={{ title: t("audiobooks.tabs.listen_now") }}
            />
            <TopTabs.Screen
              name='books'
              options={{ title: t("audiobooks.tabs.books") }}
            />
            <TopTabs.Screen
              name='authors'
              options={{ title: t("audiobooks.tabs.authors") }}
            />
          </TopTabs>
        </AudiobookLibraryIdContext>
      </LibrarySidebarFrame>
    </>
  );
};

export default Layout;
