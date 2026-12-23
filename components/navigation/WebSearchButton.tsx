import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import { HEADER_ICON_SIZE } from "@/components/common/HeaderButton";
import {
  WEB_HEADER_HEIGHT,
  WEB_HEADER_INSET,
  WEB_OVERLAY_BUTTON_ROOM,
  WEB_OVERLAY_BUTTON_SIZE,
} from "@/constants/WebHeader";
import useRouter from "@/hooks/useAppRouter";
import { requestSearchFocus } from "@/hooks/useDesktopShortcuts";
import { eventBus } from "@/utils/eventBus";
import { useAppSidebarHidden } from "./SidebarToggle";

/**
 * The search at the start of every page's header beside the app's sidebar, where
 * the tab bar with its Search is gone: opens the search page with the field
 * ready to type in. One button over the headers, which move their own aside
 * (`utils/webStyles.ts`), as the pages set their `headerLeft` themselves.
 */
export const WebSearchButton: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const sidebarHidden = useAppSidebarHidden();
  return (
    <Pressable
      testID='web-search-button'
      accessibilityRole='button'
      accessibilityLabel={t("tabs.search")}
      onPress={() => {
        requestSearchFocus();
        router.dismissTo("/(auth)/(tabs)/(search)");
        // Already there: the page takes the keyboard at once.
        eventBus.emit("searchTabPressed");
      }}
      style={({ pressed }) => ({
        position: "absolute",
        top: (WEB_HEADER_HEIGHT - WEB_OVERLAY_BUTTON_SIZE) / 2,
        // After the menu button, while that is there.
        left:
          WEB_HEADER_INSET - 4 + (sidebarHidden ? WEB_OVERLAY_BUTTON_ROOM : 0),
        width: WEB_OVERLAY_BUTTON_SIZE,
        height: WEB_OVERLAY_BUTTON_SIZE,
        borderRadius: WEB_OVERLAY_BUTTON_SIZE / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? "rgba(255,255,255,0.12)" : "transparent",
        zIndex: 10,
      })}
    >
      <Ionicons name='search' size={HEADER_ICON_SIZE} color='white' />
    </Pressable>
  );
};
