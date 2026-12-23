import { Ionicons } from "@expo/vector-icons";
import { useAtomValue, useSetAtom } from "jotai";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  View,
  type ViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/common/Text";
import {
  WEB_SIDEBAR_COLLAPSED_WIDTH,
  WEB_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  SidebarCollapsibleContext,
  SidebarPaneWidthContext,
  useSidebarCollapsed,
  webSidebarCollapsedAtom,
} from "@/utils/atoms/webSidebar";

const ICON_SIZE = 20;

/** One entry of the sidebar: its icon, and its name unless it is folded. */
export const WebSidebarItem: React.FC<{
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  /** Draws the icon white on a tile of this colour, as the settings list does. */
  iconBackground?: string;
  /** In place of the icon: a profile's picture. */
  image?: ReactNode;
  selected?: boolean;
  /** The icon alone, open as folded. */
  iconOnly?: boolean;
  testID?: string;
  onPress: () => void;
}> = ({
  label,
  icon,
  iconBackground,
  image,
  selected = false,
  iconOnly = false,
  testID,
  onPress,
}) => {
  const collapsed = useSidebarCollapsed();
  const [hovered, setHovered] = useState(false);
  const color = selected ? "#FFFFFF" : hovered ? "#E5E5E5" : "#A3A3A3";
  const hidesLabel = collapsed || iconOnly;

  return (
    <Pressable
      // The browser's tooltip, which react-native-web has no prop for: the
      // folded sidebar shows no names, and an open one cuts a long one off.
      ref={(node: ViewInstance | null) => {
        if (node && Platform.OS === "web") {
          (node as unknown as HTMLElement).title = label;
        }
      }}
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 12,
        height: 40,
        borderRadius: 10,
        backgroundColor: selected
          ? "rgba(255,255,255,0.12)"
          : hovered
            ? "rgba(255,255,255,0.06)"
            : "transparent",
      }}
    >
      {image ??
        (iconBackground ? (
          <View
            style={{
              width: ICON_SIZE,
              height: ICON_SIZE,
              borderRadius: 5,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: iconBackground,
            }}
          >
            <Ionicons name={icon} size={13} color='#FFFFFF' />
          </View>
        ) : (
          <Ionicons name={icon} size={ICON_SIZE} color={color} />
        ))}
      {!hidesLabel && (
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

/** The title over a group of entries; without one, or folded, a line keeps the groups apart. */
export const WebSidebarHeading: React.FC<{ title?: string }> = ({ title }) => {
  const collapsed = useSidebarCollapsed();
  return collapsed || !title ? (
    <View
      style={{
        height: 1,
        marginVertical: 6,
        marginHorizontal: 10,
        backgroundColor: "rgba(255,255,255,0.12)",
      }}
    />
  ) : (
    <Text
      numberOfLines={1}
      className='uppercase text-[#8E8D91] text-xs'
      style={{ marginTop: 10, marginBottom: 2, marginLeft: 12 }}
    >
      {title}
    </Text>
  );
};

/** How far each sidebar was scrolled: every page draws its own copy of it. */
const scrollOffsets = new Map<string, number>();

/**
 * A page of a browser or desktop window with a sidebar at its left, as TV has
 * them. TV folds its sidebar when the focus leaves it; here a button does.
 * Whether a window has one at all is useSidebarPane's to say.
 */
export const WebSidebarFrame: React.FC<{
  /** Tells the sidebars apart, and names each for a test. */
  id: string;
  sidebar: ReactNode;
  /** Folds to its icons with a menu button. Always so in a browser. */
  collapsible?: boolean;
  children: ReactNode;
}> = ({ id, sidebar, collapsible: asked = false, children }) => {
  const { t } = useTranslation();
  const collapsible = asked || Platform.OS === "web";
  const folded = useAtomValue(webSidebarCollapsedAtom);
  const collapsed = collapsible && folded;
  const sidebarWidth = collapsed
    ? WEB_SIDEBAR_COLLAPSED_WIDTH
    : WEB_SIDEBAR_WIDTH;
  const setCollapsed = useSetAtom(webSidebarCollapsedAtom);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [paneWidth, setPaneWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const y = scrollOffsets.get(id);
    if (y) scrollRef.current?.scrollTo({ y, animated: false });
  }, [id]);

  return (
    // Around the page too: its width beside the sidebar (useSidebarPane)
    // follows whether this one is folded.
    <SidebarCollapsibleContext value={collapsible}>
      <SidebarPaneWidthContext value={paneWidth}>
        {/* Native, so it sees the tabs' own sidebar on an iPad, which stands
            over the window's left edge as a safe-area inset. */}
        <SafeAreaView
          edges={["left"]}
          style={{ flex: 1, flexDirection: "row" }}
        >
          <ScrollView
            ref={scrollRef}
            testID={`${id}-sidebar`}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={64}
            onScroll={({ nativeEvent }) =>
              scrollOffsets.set(id, nativeEvent.contentOffset.y)
            }
            style={{
              width: sidebarWidth,
              flexGrow: 0,
              flexShrink: 0,
              borderRightWidth: 1,
              borderRightColor: "rgba(255,255,255,0.08)",
            }}
            contentContainerStyle={{
              paddingHorizontal: 8,
              // Without the menu button the first entry sits right under the
              // header, as the page's first title beside it does.
              paddingTop: collapsible ? 12 : 0,
              paddingBottom: 12,
              gap: 4,
            }}
          >
            {collapsible && (
              <View style={{ alignSelf: "flex-start" }}>
                <WebSidebarItem
                  iconOnly
                  icon='menu-outline'
                  label={t(
                    collapsed
                      ? "common.expand_sidebar"
                      : "common.collapse_sidebar",
                  )}
                  onPress={() => setCollapsed(!collapsed)}
                />
              </View>
            )}
            {sidebar}
          </ScrollView>
          {/* minWidth: without it a row of cards widens the pane past the window. */}
          <View
            style={{ flex: 1, minWidth: 0 }}
            onLayout={({ nativeEvent }) =>
              setPaneWidth(nativeEvent.layout.width)
            }
          >
            {children}
          </View>
        </SafeAreaView>
      </SidebarPaneWidthContext>
    </SidebarCollapsibleContext>
  );
};
