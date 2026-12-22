import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtom, useSetAtom } from "jotai";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View, type ViewInstance } from "react-native";
import { Text } from "@/components/common/Text";
import { itemRouter } from "@/components/common/TouchableItemRouter";
import useRouter from "@/hooks/useAppRouter";
import { useLibraryPane } from "@/hooks/useLibraryPane";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import {
  librarySidebarCollapsedAtom,
  selectedLibraryIdAtom,
} from "@/utils/atoms/librarySidebar";
import { libraryIcon } from "@/utils/library/libraryIcon";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";

const SidebarItem: React.FC<{
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  collapsed: boolean;
  /** Left out for a button that is no library. */
  selected?: boolean;
  onPress: () => void;
}> = ({ label, icon, collapsed, selected, onPress }) => {
  const [hovered, setHovered] = useState(false);
  const color = selected ? "#FFFFFF" : hovered ? "#E5E5E5" : "#A3A3A3";

  return (
    <Pressable
      // The browser's tooltip, which react-native-web has no prop for: the
      // folded sidebar shows no names.
      ref={(node: ViewInstance | null) => {
        if (node) {
          (node as unknown as HTMLElement).title = collapsed ? label : "";
        }
      }}
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: selected
          ? "rgba(255,255,255,0.12)"
          : hovered
            ? "rgba(255,255,255,0.06)"
            : "transparent",
      }}
    >
      <Ionicons name={icon} size={20} color={color} />
      {!collapsed && selected !== undefined && (
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: 15,
            fontWeight: selected ? "600" : "400",
            color,
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
};

/**
 * Puts the libraries down the left of a page of the Libraries tab in a browser
 * or desktop window, as on TV. TV folds its sidebar when the focus leaves it;
 * here a button does. Everywhere else it is the page alone.
 */
export const LibrarySidebarFrame: React.FC<{
  selectedId?: string;
  /** The tab's own page picks in place; without it the page is left. */
  onPick?: (library: BaseItemDto) => void;
  children: ReactNode;
}> = (props) => {
  const { hasSidebar } = useLibraryPane();
  return hasSidebar ? <WithSidebar {...props} /> : props.children;
};

const WithSidebar: React.FC<
  React.ComponentProps<typeof LibrarySidebarFrame>
> = ({ selectedId, onPick, children }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const { sidebarWidth } = useLibraryPane();
  const { libraries } = useUserLibraries();
  const [collapsed, setCollapsed] = useAtom(librarySidebarCollapsedAtom);
  const setSelectedLibraryId = useSetAtom(selectedLibraryIdAtom);

  // The libraries are peers: going from one to the next takes the page's
  // place, so Back does not walk through every library looked at.
  const leaveFor = (library: BaseItemDto) => {
    if (opensInLibraryTab(library)) {
      setSelectedLibraryId(library.Id);
      router.dismissTo("/(auth)/(tabs)/(libraries)");
    } else if (library.Id !== selectedId) {
      router.replace(itemRouter(library, "(libraries)") as never);
    }
  };

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      <ScrollView
        testID='library-sidebar'
        showsVerticalScrollIndicator={false}
        style={{
          width: sidebarWidth,
          flexGrow: 0,
          flexShrink: 0,
          borderRightWidth: 1,
          borderRightColor: "rgba(255,255,255,0.08)",
        }}
        contentContainerStyle={{
          paddingHorizontal: 8,
          paddingVertical: 12,
          gap: 4,
        }}
      >
        <View style={{ alignSelf: "flex-start" }}>
          <SidebarItem
            label={t(
              collapsed ? "library.sidebar.expand" : "library.sidebar.collapse",
            )}
            icon='menu-outline'
            collapsed={collapsed}
            onPress={() => setCollapsed(!collapsed)}
          />
        </View>
        {libraries.map((library) => (
          <SidebarItem
            key={library.Id}
            label={library.Name ?? ""}
            icon={libraryIcon(library)}
            collapsed={collapsed}
            selected={library.Id === selectedId}
            onPress={() => (onPick ?? leaveFor)(library)}
          />
        ))}
      </ScrollView>
      {/* minWidth: without it a row of cards widens the pane past the window. */}
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
};
