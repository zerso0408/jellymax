import { Ionicons } from "@expo/vector-icons";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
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
import { WEB_SIDEBAR_WIDTH } from "@/constants/WebSidebar";
import { usePaneWidth } from "@/hooks/useSidebarPane";
import { SidebarPaneWidthContext } from "@/utils/atoms/webSidebar";

const ICON_SIZE = 20;

/** One entry of the sidebar: its icon and its name. */
export const WebSidebarItem: React.FC<{
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  /** Draws the icon white on a tile of this colour, as the settings list does. */
  iconBackground?: string;
  selected?: boolean;
  testID?: string;
  onPress: () => void;
}> = ({ label, icon, iconBackground, selected = false, testID, onPress }) => {
  const [hovered, setHovered] = useState(false);
  const color = selected ? "#FFFFFF" : hovered ? "#E5E5E5" : "#A3A3A3";

  return (
    <Pressable
      // The browser's tooltip, which react-native-web has no prop for: a long
      // name is cut off.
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
      {iconBackground ? (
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
      )}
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
    </Pressable>
  );
};

/** The title over a group of entries. */
export const WebSidebarHeading: React.FC<{ title: string }> = ({ title }) => (
  <Text
    numberOfLines={1}
    className='uppercase text-[#8E8D91] text-xs'
    style={{ marginTop: 10, marginBottom: 2, marginLeft: 12 }}
  >
    {title}
  </Text>
);

/** How far each sidebar was scrolled: every page draws its own copy of it. */
const scrollOffsets = new Map<string, number>();

/**
 * A page with a list of entries down its left, the settings' categories: in a
 * browser or desktop window and on a wide iPad, beside the app's own sidebar.
 * Whether a window has one at all is useSidebarPane's to say.
 */
export const WebSidebarFrame: React.FC<{
  /** Tells the sidebars apart, and names each for a test. */
  id: string;
  sidebar: ReactNode;
  children: ReactNode;
}> = ({ id, sidebar, children }) => {
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Until it is measured, what this sidebar leaves of the page's room.
  const roomWidth = usePaneWidth();
  const [measured, setMeasured] = useState<number | null>(null);

  useLayoutEffect(() => {
    const y = scrollOffsets.get(id);
    if (y) scrollRef.current?.scrollTo({ y, animated: false });
  }, [id]);

  return (
    <SidebarPaneWidthContext value={measured ?? roomWidth - WEB_SIDEBAR_WIDTH}>
      {/* Native, so it sees the safe area on the left of an iPad. */}
      <SafeAreaView edges={["left"]} style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView
          ref={scrollRef}
          testID={`${id}-sidebar`}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={64}
          onScroll={({ nativeEvent }) =>
            scrollOffsets.set(id, nativeEvent.contentOffset.y)
          }
          style={{
            width: WEB_SIDEBAR_WIDTH,
            flexGrow: 0,
            flexShrink: 0,
            borderRightWidth: 1,
            borderRightColor: "rgba(255,255,255,0.08)",
          }}
          // The first entry sits right under the header, as the page's first
          // title beside it does.
          contentContainerStyle={{
            paddingHorizontal: 8,
            paddingBottom: 12,
            gap: 4,
          }}
        >
          {sidebar}
        </ScrollView>
        {/* minWidth: without it a row of cards widens the pane past the window. */}
        <View
          style={{ flex: 1, minWidth: 0 }}
          onLayout={({ nativeEvent }) => setMeasured(nativeEvent.layout.width)}
        >
          {children}
        </View>
      </SafeAreaView>
    </SidebarPaneWidthContext>
  );
};
