import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useGlobalSearchParams, useSegments } from "expo-router";
import { useAtom, useAtomValue } from "jotai";
import {
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  Pressable,
  ScrollView,
  View,
  type ViewInstance,
} from "react-native";
import { Text } from "@/components/common/Text";
import {
  isBookLibrary,
  itemRouter,
} from "@/components/common/TouchableItemRouter";
import { SidebarHideButton } from "@/components/navigation/SidebarToggle";
import { ProfileAvatar } from "@/components/profiles/ProfileAvatar";
import { QuickConnect } from "@/components/settings/QuickConnect";
import { Colors } from "@/constants/Colors";
import {
  APP_SIDEBAR_ICON_SIZE,
  APP_SIDEBAR_SELECTED_FILL,
  APP_SIDEBAR_WIDTH,
  APP_SIDEBAR_MORE_PAGE_DELAY_MS as MORE_PAGE_DELAY_MS,
} from "@/constants/WebSidebar";
import useRouter from "@/hooks/useAppRouter";
import {
  useBookLibraryHref,
  usePrefetchBookLibraryKinds,
} from "@/hooks/useBooks";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useMenuLinks } from "@/hooks/useMenuLinks";
import { useOpenCustomLink } from "@/hooks/useOpenCustomLink";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { useSettings } from "@/utils/atoms/settings";
import { AppSidebarPickContext } from "@/utils/atoms/webSidebar";
import { downloadsSupported } from "@/utils/downloadsSupported";
import { eventBus } from "@/utils/eventBus";
import { libraryIcon } from "@/utils/library/libraryIcon";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";
import { showsWatchlists } from "@/utils/tvTabs";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const TABS = "/(auth)/(tabs)";

/** One entry: a tinted icon and its name, filled with the accent when picked. */
const SidebarRow: React.FC<{
  label: string;
  icon?: IconName;
  image?: ReactNode;
  selected?: boolean;
  testID?: string;
  onPress: () => void;
}> = ({ label, icon, image, selected = false, testID, onPress }) => {
  const [hovered, setHovered] = useState(false);
  const afterPick = useContext(AppSidebarPickContext);
  return (
    <Pressable
      // The browser's tooltip, for a name the sidebar cuts off.
      ref={(node: ViewInstance | null) => {
        if (node && Platform.OS === "web") {
          (node as unknown as HTMLElement).title = label;
        }
      }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        onPress();
        afterPick?.();
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        height: 40,
        paddingHorizontal: 12,
        borderRadius: 10,
        // Picked, a soft fill as in Apple's own sidebars; the accent itself is
        // white, and a white row would hide its label.
        backgroundColor: selected
          ? APP_SIDEBAR_SELECTED_FILL
          : pressed || hovered
            ? "rgba(255,255,255,0.08)"
            : "transparent",
      })}
    >
      {image ?? (
        <Ionicons
          name={icon}
          size={APP_SIDEBAR_ICON_SIZE}
          color={selected ? "#FFFFFF" : Colors.primary}
        />
      )}
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontSize: 16,
          fontWeight: selected ? "600" : "400",
          color: "#FFFFFF",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
};

/** A group's title, as Apple's sidebars set it: small, bold and grey. */
const SidebarHeading: React.FC<{ title: string }> = ({ title }) => (
  <Text
    numberOfLines={1}
    style={{
      marginTop: 18,
      marginBottom: 4,
      marginHorizontal: 12,
      fontSize: 13,
      fontWeight: "600",
      color: "#8E8E93",
    }}
  >
    {title}
  </Text>
);

/** The admin's own links, as the More menu lists them. */
const CustomLinkRows: React.FC = () => {
  const { t } = useTranslation();
  const { data: links = [] } = useMenuLinks();
  const openLink = useOpenCustomLink();
  if (links.length === 0) return null;
  return (
    <>
      <SidebarHeading title={t("tabs.custom_links")} />
      {links.map((link, index) => (
        <SidebarRow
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

/**
 * The app's navigation on a wide iPad and in a wide browser or desktop
 * window, in the tab bar's place: one sidebar,
 * as Apple's TV and Music apps have, with the tabs, every library and what
 * the More tab holds. The native tab bar cannot hold the libraries, which
 * come from the server, nor groups of entries.
 */
export const AppSidebar: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const segments = useSegments() as string[];
  const { libraryId: routeLibraryId } = useGlobalSearchParams<{
    libraryId?: string;
  }>();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const kidsMode = useKidsMode();
  const { libraries } = useUserLibraries();
  const bookLibraryIds = useMemo(
    () =>
      libraries
        .filter(isBookLibrary)
        .flatMap((library) => (library.Id ? [library.Id] : [])),
    [libraries],
  );
  usePrefetchBookLibraryKinds(bookLibraryIds);
  const bookLibraryHref = useBookLibraryHref();
  const [selectedLibraryId, setSelectedLibraryId] = useAtom(
    selectedLibraryIdAtom,
  );

  const tab = segments[2];
  const page = segments[3];
  const atTabRoot = page === undefined || page === "index";
  // Downloads is a page of Home's tab ("/(auth)/(tabs)/(home)/downloads"),
  // with a row of its own: there it is picked, not Home.
  const onDownloads = tab === "(home)" && page === "downloads";
  const isAdmin = !!user?.Policy?.IsAdministrator;

  // The library on screen: a library's own page names it; the tab's page shows
  // the one picked last, or the first it can show (LibrarySidebarHome).
  const openLibraryId =
    tab !== "(libraries)"
      ? undefined
      : atTabRoot
        ? (
            libraries.find((library) => library.Id === selectedLibraryId) ??
            libraries.find(opensInLibraryTab)
          )?.Id
        : // Only a library's own page: over it the parameter is still the last
          // library's that had one.
          segments.includes("[libraryId]")
          ? routeLibraryId
          : undefined;
  // A film or an album over it belongs to the library it was opened from.
  const lastLibraryId = useRef(openLibraryId);
  useEffect(() => {
    if (openLibraryId) lastLibraryId.current = openLibraryId;
  }, [openLibraryId]);
  const shownLibraryId =
    tab === "(libraries)"
      ? (openLibraryId ?? lastLibraryId.current)
      : undefined;

  const moreSection =
    tab !== "(more)"
      ? undefined
      : atTabRoot || page === "favorites"
        ? "favorites"
        : page === "add-profile"
          ? "profiles"
          : page;

  const go = (path: string) => router.navigate(path as never);
  // A tab's own page, whatever lay over it gone: `navigate` put another one on
  // top at every press, all of them kept alive.
  const openTab = (group: string) =>
    router.dismissTo(`${TABS}/${group}` as never);
  // A page of the More tab: the tab first, then the page. A tab not shown yet
  // has no navigator, and a page asked for in it was dropped; from its root
  // the entries are peers, so one replaces the other instead of piling up.
  const openMore = (page: string) => {
    openTab("(more)");
    const path = `${TABS}/(more)/${page}`;
    if (tab === "(more)") go(path);
    else setTimeout(() => go(path), MORE_PAGE_DELAY_MS);
  };

  const openLibrary = (library: BaseItemDto) => {
    if (opensInLibraryTab(library)) {
      setSelectedLibraryId(library.Id);
      openTab("(libraries)");
      return;
    }
    // A `books` library of audiobooks straight to their page: through the
    // e-book page, which then gave way to it, the press built both.
    const path =
      isBookLibrary(library) && library.Id
        ? bookLibraryHref(library.Id)
        : (itemRouter(library, "(libraries)") as string);
    if (tab === "(libraries)") {
      if (library.Id === openLibraryId) return;
      // Peers as well: one takes the other's place over the tab's page.
      if (!atTabRoot) openTab("(libraries)");
      go(path);
      return;
    }
    // From another tab, back to the library still open in its own: `navigate`
    // built it again on top of the one there, each kept alive, and the page
    // came up seconds late with a back button to itself.
    if (library.Id === lastLibraryId.current) {
      router.dismissTo(path as never);
      return;
    }
    // Another library takes that one's place, over the tab's page. A tab not
    // shown yet holds no page to clear.
    if (lastLibraryId.current) openTab("(libraries)");
    go(path);
  };

  return (
    <View
      testID='app-sidebar'
      style={{
        width: APP_SIDEBAR_WIDTH,
        backgroundColor: "#0E0E10",
        borderRightWidth: 1,
        borderRightColor: "rgba(255,255,255,0.08)",
      }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior='never'
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 10,
          gap: 2,
        }}
      >
        {/* The profile, and the button that puts the sidebar away. */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {user?.Id && api?.basePath && (
              <SidebarRow
                label={user.Name ?? ""}
                image={
                  <ProfileAvatar
                    serverUrl={api.basePath}
                    userId={user.Id}
                    name={user.Name ?? ""}
                    primaryImageTag={user.PrimaryImageTag ?? undefined}
                    size={APP_SIDEBAR_ICON_SIZE + 4}
                  />
                }
                selected={moreSection === "profiles"}
                onPress={() => openMore("profiles")}
              />
            )}
          </View>
          <SidebarHideButton />
        </View>
        <View style={{ height: 10 }} />
        <SidebarRow
          label={t("tabs.home")}
          icon='home-outline'
          selected={tab === "(home)" && !onDownloads}
          onPress={() => {
            if (tab === "(home)" && atTabRoot) eventBus.emit("scrollToTop");
            else openTab("(home)");
          }}
        />
        <SidebarRow
          label={t("tabs.search")}
          icon='search-outline'
          selected={tab === "(search)"}
          onPress={() => {
            if (tab === "(search)" && atTabRoot)
              eventBus.emit("searchTabPressed");
            else openTab("(search)");
          }}
        />

        {libraries.length > 0 && <SidebarHeading title={t("tabs.library")} />}
        {libraries.map((library) => (
          <SidebarRow
            key={library.Id}
            testID={`app-sidebar-library-${library.Id}`}
            label={library.Name ?? ""}
            icon={libraryIcon(library)}
            selected={library.Id === shownLibraryId}
            onPress={() => openLibrary(library)}
          />
        ))}

        <SidebarHeading title={t("more.your_media")} />
        <SidebarRow
          label={t("tabs.favorites")}
          icon='heart-outline'
          selected={moreSection === "favorites"}
          onPress={() => openTab("(more)")}
        />
        {showsWatchlists(settings) && !kidsMode && (
          <SidebarRow
            label={t("watchlists.title")}
            icon='list-outline'
            selected={moreSection === "watchlists"}
            onPress={() => openMore("watchlists")}
          />
        )}
        {downloadsSupported && (
          <SidebarRow
            label={t("home.downloads.downloads_title")}
            icon='arrow-down-circle-outline'
            selected={onDownloads}
            onPress={() => router.push("/(auth)/downloads")}
          />
        )}

        {settings?.showCustomMenuLinks && <CustomLinkRows />}

        {!kidsMode && (
          <>
            <SidebarHeading title={t("more.other_devices")} />
            <QuickConnect
              renderTrigger={(openSheet) => (
                <SidebarRow
                  label={t("home.settings.quick_connect.quick_connect_title")}
                  icon='key-outline'
                  onPress={openSheet}
                />
              )}
            />
            <SidebarRow
              label={t("pairing.pair_with_phone")}
              icon='tv-outline'
              selected={moreSection === "companion-login"}
              onPress={() => openMore("companion-login")}
            />
            <SidebarRow
              label={t("remote.title")}
              icon='phone-portrait-outline'
              selected={moreSection === "remote"}
              onPress={() => openMore("remote")}
            />

            <View
              style={{
                height: 1,
                marginVertical: 10,
                marginHorizontal: 12,
                backgroundColor: "rgba(255,255,255,0.1)",
              }}
            />
            {isAdmin && (
              <SidebarRow
                label={t("home.sessions.title")}
                icon='play-circle-outline'
                selected={moreSection === "sessions"}
                onPress={() => openMore("sessions")}
              />
            )}
            {isAdmin && (
              <SidebarRow
                label={t("server_admin.title")}
                icon='server-outline'
                selected={moreSection === "server"}
                onPress={() => openMore("server")}
              />
            )}
            <SidebarRow
              label={t("tabs.settings")}
              icon='settings-outline'
              selected={moreSection === "settings"}
              onPress={() => openMore("settings")}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
};
