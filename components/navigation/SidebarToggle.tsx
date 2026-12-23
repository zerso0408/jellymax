import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable } from "react-native";
import {
  HEADER_ICON_SIZE,
  HeaderButton,
} from "@/components/common/HeaderButton";
import {
  WEB_HEADER_HEIGHT,
  WEB_HEADER_INSET,
  WEB_OVERLAY_BUTTON_SIZE,
} from "@/constants/WebHeader";
import { useAppSidebar } from "@/hooks/useAppSidebar";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  appSidebarHiddenAtom,
  sidebarSwipeSpotsAtom,
  sidebarToggleSpotsAtom,
} from "@/utils/atoms/webSidebar";

const isWeb = Platform.OS === "web";

const FLOATING_TOGGLE_TOP_OFFSET = -3;

/** Whether the app's sidebar could show here but is put away. */
export const useAppSidebarHidden = () => {
  const appSidebar = useAppSidebar();
  const hidden = useAtomValue(appSidebarHiddenAtom);
  return appSidebar && hidden;
};

/** Counts a focused screen in `atom` while `free` holds. */
const useFocusedSpot = (atom: typeof sidebarToggleSpotsAtom, free: boolean) => {
  const setSpots = useSetAtom(atom);
  useFocusEffect(
    useCallback(() => {
      if (!free) return;
      setSpots((n) => n + 1);
      return () => setSpots((n) => n - 1);
    }, [free, setSpots]),
  );
};

/**
 * A focused screen whose header leaves its leading corner free (no back
 * button there) offers it to the floating menu button, and its left edge to
 * the swipe that brings the sidebar out. `free` false, or a screen out of
 * focus, offers nothing.
 */
export const useSidebarToggleSpot = (free = true) => {
  useFocusedSpot(sidebarToggleSpotsAtom, free);
  useFocusedSpot(sidebarSwipeSpotsAtom, free);
};

/**
 * The left edge alone, for a screen with a ☰ of its own (Home's header): with
 * no back button there, a swipe from it can bring the sidebar out.
 */
export const useSidebarSwipeSpot = (free = true) => {
  useFocusedSpot(sidebarSwipeSpotsAtom, free);
};

/** The sidebar's own button, at its top: puts it away. */
export const SidebarHideButton: React.FC = () => {
  const { t } = useTranslation();
  const setHidden = useSetAtom(appSidebarHiddenAtom);
  return (
    <Pressable
      testID='app-sidebar-hide'
      accessibilityRole='button'
      accessibilityLabel={t("common.collapse_sidebar")}
      hitSlop={10}
      onPress={() => setHidden(true)}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? "rgba(255,255,255,0.12)" : "transparent",
      })}
    >
      <Ionicons name='menu' size={HEADER_ICON_SIZE} color='white' />
    </Pressable>
  );
};

/** The menu button in a header's group (Home's), bringing the sidebar back. */
export const SidebarShowHeaderButton: React.FC = () => {
  const { t } = useTranslation();
  const setHidden = useSetAtom(appSidebarHiddenAtom);
  return (
    <HeaderButton
      accessibilityLabel={t("common.expand_sidebar")}
      onPress={() => setHidden(false)}
    >
      <Ionicons name='menu' size={HEADER_ICON_SIZE} color='white' />
    </HeaderButton>
  );
};

/**
 * The menu button over the page's leading corner while the sidebar is put
 * away, where the focused screen's header leaves that corner free. In a
 * browser always: the header there moves its back button and title aside
 * (WEB_OVERLAY_BUTTON_ROOM).
 */
export const FloatingSidebarToggle: React.FC = () => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [hidden, setHidden] = useAtom(appSidebarHiddenAtom);
  const spots = useAtomValue(sidebarToggleSpotsAtom);
  if (!hidden || (spots <= 0 && !isWeb)) return null;
  return (
    <Pressable
      testID='app-sidebar-show'
      accessibilityRole='button'
      accessibilityLabel={t("common.expand_sidebar")}
      onPress={() => setHidden(false)}
      style={({ pressed }) => ({
        position: "absolute",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
        ...(isWeb
          ? {
              top: (WEB_HEADER_HEIGHT - WEB_OVERLAY_BUTTON_SIZE) / 2,
              left: WEB_HEADER_INSET - 4,
              width: WEB_OVERLAY_BUTTON_SIZE,
              height: WEB_OVERLAY_BUTTON_SIZE,
              borderRadius: WEB_OVERLAY_BUTTON_SIZE / 2,
              backgroundColor: pressed
                ? "rgba(255,255,255,0.12)"
                : "transparent",
            }
          : {
              // Centred on the header's glass buttons, which iOS draws a
              // little above the middle of its bar.
              top: insets.top + FLOATING_TOGGLE_TOP_OFFSET,
              left: insets.left + 16,
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: pressed
                ? "rgba(70,70,74,0.95)"
                : "rgba(44,44,46,0.85)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.08)",
            }),
      })}
    >
      <Ionicons name='menu' size={HEADER_ICON_SIZE} color='white' />
    </Pressable>
  );
};
