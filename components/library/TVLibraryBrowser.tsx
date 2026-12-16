import { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  CollectionType,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getUserViewApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  TVFocusGuideView,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { useTVFocusAnimation } from "@/components/tv/hooks/useTVFocusAnimation";
import { TV_LIBRARY_PREVIEW_DELAY_MS } from "@/constants/LibraryOverview";
import { getTVContentTop, useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useTVBackPress } from "@/hooks/useTVBackPress";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useSettings } from "@/utils/atoms/settings";
import { requestTVFocus } from "@/utils/requestTVFocus";
import { scaleSize } from "@/utils/scaleSize";
import {
  TVLibraryOverview,
  type TVLibraryOverviewBack,
} from "./TVLibraryOverview";

/** The sidebar's width while the focus is on it, beside the preview. */
const SIDEBAR_WIDTH = scaleSize(300);
// An item's icon and the room around it: all the folded sidebar shows.
const ITEM_PADDING = scaleSize(18);
const ICON_SIZE = scaleSize(30);
const SIDEBAR_RIGHT_PADDING = scaleSize(12);
// The sidebar hugs the screen's left edge, past the safe area the pages keep,
// leaving only the room the focused item's scale needs.
const SIDEBAR_LEFT_PADDING = scaleSize(12);
const SIDEBAR_ANIMATION_MS = 220;
/**
 * How long a blurred sidebar item waits before the sidebar folds: walking
 * from one item to the next blurs one before the other takes the focus.
 */
const SIDEBAR_FOLD_DELAY_MS = 60;

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const ICONS: Partial<Record<CollectionType, IconName>> = {
  movies: "film-outline",
  tvshows: "tv-outline",
  homevideos: "videocam-outline",
  boxsets: "albums-outline",
  playlists: "list-outline",
  folders: "folder-outline",
  livetv: "radio-outline",
  musicvideos: "musical-notes-outline",
  photos: "images-outline",
};

const TVLibrarySidebarItem: React.FC<{
  library: BaseItemDto;
  selected: boolean;
  /** Only the icon shows while the focus is in the preview. */
  folded: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onPress: () => void;
  itemRef?: React.Ref<ViewInstance>;
}> = ({ library, selected, folded, onFocus, onBlur, onPress, itemRef }) => {
  const typography = useScaledTVTypography();
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount: 1.04, duration: 120, onFocus, onBlur });
  const color = focused ? "#000000" : selected ? "#FFFFFF" : "#A3A3A3";

  return (
    <Pressable
      ref={itemRef}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      accessibilityRole='button'
      accessibilityLabel={library.Name ?? undefined}
      accessibilityState={{ selected }}
    >
      <Animated.View
        style={[
          animatedStyle,
          {
            flexDirection: "row",
            alignItems: "center",
            alignSelf: folded ? "flex-start" : "stretch",
            gap: scaleSize(16),
            paddingHorizontal: ITEM_PADDING,
            paddingVertical: scaleSize(14),
            borderRadius: scaleSize(16),
            backgroundColor: focused
              ? "#FFFFFF"
              : selected
                ? "rgba(255,255,255,0.12)"
                : "transparent",
          },
        ]}
      >
        <Ionicons
          name={
            (library.CollectionType && ICONS[library.CollectionType]) ||
            "folder-outline"
          }
          size={ICON_SIZE}
          color={color}
        />
        {!folded && (
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: typography.callout,
              fontWeight: focused || selected ? "600" : "400",
              color,
            }}
          >
            {library.Name}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
};

/**
 * The TV Libraries tab, laid out as Plex does: the libraries as a sidebar on
 * the left, and on the right what the library the focus is on holds. Select
 * on a library moves the focus into it; the sidebar stays.
 */
export const TVLibraryBrowser: React.FC = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  // Shared with the phone's list and Home: one answer for every screen.
  const { data: userViews, isLoading } = useQuery({
    queryKey: ["user-views", user?.Id],
    queryFn: async () =>
      (await getUserViewApi(api!).getUserViews({ userId: user?.Id })).data
        .Items ?? [],
    staleTime: 60 * 1000,
    enabled: !!api && !!user?.Id,
  });

  // TV plays neither music nor books, as the list before it.
  const libraries = useMemo(
    () =>
      (userViews ?? []).filter(
        (library) =>
          !settings?.hiddenLibraries?.includes(library.Id!) &&
          library.CollectionType !== "books" &&
          library.CollectionType !== "music",
      ),
    [userViews, settings?.hiddenLibraries],
  );

  const [previewId, setPreviewId] = useState<string | undefined>();
  const preview =
    libraries.find((library) => library.Id === previewId) ?? libraries[0];

  // The preview follows the focus once it rests on a library, so walking
  // down the list does not load every library on the way.
  const previewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(previewTimer.current), []);
  const followFocus = useCallback((id: string) => {
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(
      () => setPreviewId(id),
      TV_LIBRARY_PREVIEW_DELAY_MS,
    );
  }, []);

  // The pane's selected segment. Held in state as well: the pane's focus
  // guide learns its destination by re-rendering.
  const entryRef = useRef<ViewInstance | null>(null);
  const [entryNode, setEntryNode] = useState<ViewInstance | null>(null);
  const setEntry = useCallback((node: ViewInstance | null) => {
    entryRef.current = node;
    setEntryNode(node);
  }, []);
  const [pendingEntry, setPendingEntry] = useState(false);
  const enter = useCallback((id: string) => {
    clearTimeout(previewTimer.current);
    setPreviewId(id);
    setPendingEntry(true);
  }, []);
  // The pane may still be another library's when select comes, so the focus
  // moves once the selected one is drawn.
  useEffect(() => {
    if (!pendingEntry) return;
    setPendingEntry(false);
    requestTVFocus(entryRef.current);
  }, [pendingEntry]);

  // Back steps out one level: from a library's full grid to its rows, from
  // the pane to the library it shows in the sidebar. Only the sidebar lets the
  // press through, to the tab's own back. Android TV only in practice: on
  // tvOS the native tab bar takes the menu press first and moves the focus up
  // to itself, as every tvOS app does. The focus enters the pane on its
  // segments, so their focus says the pane holds it. One subscription for the
  // screen's life, reading refs: re-subscribing would put it ahead of a sheet
  // the grid opens later, which must close first.
  const paneFocused = useRef(false);
  const overviewBack = useRef<TVLibraryOverviewBack | null>(null);
  const selectedItemRef = useRef<ViewInstance | null>(null);
  // The sidebar shows only its icons unless the focus is on it, so the
  // preview gets the room; it opens while the focus is on one of its items.
  const [folded, setFolded] = useState(true);
  const foldTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isFocused = useIsFocused();
  const screenFocused = useRef(isFocused);
  screenFocused.current = isFocused;
  const onPaneFocus = useCallback(() => {
    paneFocused.current = true;
    // The focus can reach the pane from the tab bar, never passing the
    // sidebar, whose blur alone folded it.
    clearTimeout(foldTimer.current);
    setFolded(true);
  }, []);
  useTVBackPress(() => {
    if (!screenFocused.current || !paneFocused.current) return false;
    if (overviewBack.current?.()) return true;
    paneFocused.current = false;
    requestTVFocus(selectedItemRef.current);
    return true;
  }, []);

  useEffect(() => () => clearTimeout(foldTimer.current), []);
  const onItemFocus = useCallback(
    (id: string) => {
      paneFocused.current = false;
      clearTimeout(foldTimer.current);
      setFolded(false);
      followFocus(id);
    },
    [followFocus],
  );
  const onItemBlur = useCallback(() => {
    clearTimeout(foldTimer.current);
    foldTimer.current = setTimeout(
      () => setFolded(true),
      SIDEBAR_FOLD_DELAY_MS,
    );
  }, []);

  const sidebarLeft = SIDEBAR_LEFT_PADDING;
  const foldedWidth =
    sidebarLeft + ITEM_PADDING * 2 + ICON_SIZE + SIDEBAR_RIGHT_PADDING;
  const sidebarWidth = useRef(new Animated.Value(SIDEBAR_WIDTH)).current;
  useEffect(() => {
    Animated.timing(sidebarWidth, {
      toValue: folded ? foldedWidth : SIDEBAR_WIDTH,
      duration: SIDEBAR_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      // Width is a layout property, which the native driver cannot animate.
      useNativeDriver: false,
    }).start();
  }, [folded, foldedWidth, sidebarWidth]);

  if (isLoading && libraries.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Loader />
      </View>
    );
  }

  if (!preview) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ fontSize: typography.body, color: "#737373" }}>
          {t("library.no_libraries_found")}
        </Text>
      </View>
    );
  }

  const contentTop = getTVContentTop(insets.top, scaleSize(80));

  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        paddingTop: contentTop,
      }}
    >
      <Animated.View style={{ width: sidebarWidth, overflow: "hidden" }}>
        {/* autoFocus: back from the preview lands on the library it shows. */}
        <TVFocusGuideView autoFocus style={{ flex: 1 }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ overflow: "visible" }}
            contentContainerStyle={{
              paddingLeft: sidebarLeft,
              paddingRight: SIDEBAR_RIGHT_PADDING,
              // Room for the focused item's scale inside the clipped column.
              paddingTop: scaleSize(8),
              paddingBottom: insets.bottom + sizes.gaps.large,
              gap: scaleSize(6),
            }}
          >
            {libraries.map((library) => (
              <TVLibrarySidebarItem
                key={library.Id}
                library={library}
                selected={library.Id === preview.Id}
                folded={folded}
                onFocus={() => onItemFocus(library.Id!)}
                onBlur={onItemBlur}
                onPress={() => enter(library.Id!)}
                itemRef={
                  library.Id === preview.Id
                    ? (node: ViewInstance | null) => {
                        selectedItemRef.current = node;
                      }
                    : undefined
                }
              />
            ))}
          </ScrollView>
        </TVFocusGuideView>
      </Animated.View>

      {/* The focus comes into the pane on its segments, from the libraries
          and from the tab bar alike, wherever the pane has scrolled to. */}
      <TVFocusGuideView
        destinations={entryNode ? [entryNode] : undefined}
        style={{ flex: 1 }}
      >
        <TVLibraryOverview
          key={preview.Id}
          library={preview}
          entryRef={setEntry}
          backRef={overviewBack}
          onFocusEnter={onPaneFocus}
          width={windowWidth - SIDEBAR_WIDTH}
          height={windowHeight - contentTop}
        />
      </TVFocusGuideView>
    </View>
  );
};
