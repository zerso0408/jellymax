import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  TVFocusGuideView,
  View,
  type ViewInstance,
} from "react-native";
import { Text } from "@/components/common/Text";
import { TVButton } from "@/components/tv/TVButton";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { requestTVFocus } from "@/utils/requestTVFocus";
import { scaleSize } from "@/utils/scaleSize";

// One fixed width for every action: neighbours of uneven size read as a
// rendering bug on TV, and the labels differ in length in every language.
const ACTION_WIDTH = scaleSize(210);
const DISABLED_OPACITY = 0.4;
// Long enough for the sheet's route to have left the screen.
const FOCUS_RESTORE_DELAY_MS = 300;

export interface TVLibraryToolbarAction {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

interface Props {
  /** Left out where the page above already names the library. */
  title?: string;
  /** How many titles the list holds; unknown hides it. */
  count?: number | null;
  /** The library's tabs, when it has more than one. */
  tabs?: React.ReactNode;
  actions: TVLibraryToolbarAction[];
  /**
   * A tab without filters has no actions. They are hidden rather than
   * unmounted: mounted again, the first one's preferred focus would pull the
   * focus off the tab that was just pressed.
   */
  actionsHidden?: boolean;
  /** What the filters are set to, shown under the row while any is. */
  summary?: string;
  /**
   * The action to hand the focus back to, by key. A sheet that closes leaves
   * Android TV with nothing focused, and the next Back then leaves the page:
   * the page asks for the button that opened the sheet. A new object asks
   * again.
   */
  focusRequest?: { key: string } | null;
  /**
   * Off where the toolbar opens inside a tab root, which must not take the
   * focus as it mounts (tv-preferred-focus-grabs-on-mount).
   */
  preferredFocus?: boolean;
}

/** A button of the toolbar, and of the Libraries pane's header. */
export const TVLibraryActionButton: React.FC<{
  action: TVLibraryToolbarAction;
  hasTVPreferredFocus?: boolean;
  refSetter?: (ref: ViewInstance | null) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}> = ({ action, hasTVPreferredFocus, refSetter, onFocus, onBlur }) => {
  const typography = useScaledTVTypography();
  return (
    <TVButton
      onPress={action.onPress}
      disabled={action.disabled}
      variant='glass'
      hasTVPreferredFocus={hasTVPreferredFocus}
      refSetter={refSetter}
      onFocus={onFocus}
      onBlur={onBlur}
      style={{
        width: ACTION_WIDTH,
        opacity: action.disabled ? DISABLED_OPACITY : 1,
      }}
    >
      <Ionicons
        name={action.icon}
        size={scaleSize(24)}
        color='#FFFFFF'
        style={{ marginRight: scaleSize(8) }}
      />
      <Text
        numberOfLines={1}
        style={{
          fontSize: typography.callout,
          fontWeight: "bold",
          color: "#FFFFFF",
          flexShrink: 1,
        }}
      >
        {action.label}
      </Text>
    </TVButton>
  );
};

/**
 * The one row above a TV library's posters: its name, its tabs and its
 * actions. Everything an action sets lives in a sheet, so the posters start
 * right below. A focus guide as wide as the page: tvOS only moves the focus
 * to what lies straight ahead, and the posters are narrower than this row.
 */
export const TVLibraryToolbar: React.FC<Props> = ({
  title,
  count,
  tabs,
  actions,
  actionsHidden = false,
  summary,
  focusRequest,
  preferredFocus = true,
}) => {
  const typography = useScaledTVTypography();
  const { t, i18n } = useTranslation();
  const buttons = useRef<Record<string, ViewInstance | null>>({});

  // A disabled Play all or Shuffle cannot take preferred focus while the movie grid loads;
  // tvOS can then fall back to Home's native tab (docs/conventions/tv.md).
  const preferredActionKey = !preferredFocus
    ? undefined
    : Platform.isTV &&
        Platform.OS === "ios" &&
        ["play", "shuffle"].includes(actions[0]?.key)
      ? (
          actions.find((action) => action.key === "sort" && !action.disabled) ??
          actions.find((action) => !action.disabled)
        )?.key
      : actions[0]?.key;

  useEffect(() => {
    if (!focusRequest) return;
    const timer = setTimeout(
      () => requestTVFocus(buttons.current[focusRequest.key]),
      FOCUS_RESTORE_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [focusRequest]);

  return (
    <View style={{ paddingBottom: scaleSize(24) }}>
      <TVFocusGuideView
        autoFocus
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: scaleSize(24),
        }}
      >
        {title ? (
          <Text
            numberOfLines={1}
            style={{
              fontSize: typography.heading,
              fontWeight: "bold",
              color: "#FFFFFF",
              flexShrink: 1,
            }}
          >
            {title}
          </Text>
        ) : null}
        {count != null ? (
          <Text
            numberOfLines={1}
            style={{
              fontSize: typography.callout,
              color: "rgba(255,255,255,0.6)",
            }}
          >
            {t("library.item_count", {
              count,
              formatted: count.toLocaleString(i18n.language),
            })}
          </Text>
        ) : null}
        {tabs}
        <View style={{ flex: 1 }} />
        <View
          style={{
            display: actionsHidden ? "none" : "flex",
            flexDirection: "row",
            gap: scaleSize(12),
          }}
        >
          {actions.map((action) => (
            <TVLibraryActionButton
              key={action.key}
              action={action}
              hasTVPreferredFocus={action.key === preferredActionKey}
              refSetter={(ref) => {
                buttons.current[action.key] = ref;
              }}
            />
          ))}
        </View>
      </TVFocusGuideView>
      {!!summary && !actionsHidden && (
        <Text
          numberOfLines={1}
          style={{
            fontSize: typography.callout,
            color: "rgba(255,255,255,0.6)",
            paddingTop: scaleSize(16),
          }}
        >
          {summary}
        </Text>
      )}
    </View>
  );
};
