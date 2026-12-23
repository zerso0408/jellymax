import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import {
  nestedTabPageScreenOptions,
  stackScreenOptions,
  watchlistSheetScreenOptions,
} from "@/components/stacks/NestedTabPageStack";
import { useAppSidebar } from "@/hooks/useAppSidebar";
import { useSettings } from "@/utils/atoms/settings";

/**
 * A library's own pages: with the app's sidebar they are its peers, one
 * taking the other's place, and come in as a tab does, without the push's
 * slide. It ran after the sidebar had already marked the new library.
 */
const LIBRARY_PAGE_ANIMATION = { animation: "none" } as const;

// Deep entries into this tab — the home "See All" button, or tapping a library /
// playlist row from another tab (see `itemRouter` in TouchableItemRouter) — push a
// fully qualified `(libraries)` path from outside the tab. Without an anchor the
// tab's stack is built as just [detail]: there is nothing to pop to, so the screen
// has no back button and the tab stays pinned to that library, because pop-to-top
// on a single-route stack does nothing. Anchoring the group to `index` seeds the
// library list underneath, and the native stack renders its own back button.
//
// TV is excluded on purpose: its "See All" flow deliberately collapses the stack
// back to [detail] and intercepts Back itself — see [libraryId].tsx.
export const unstable_settings = Platform.isTV ? {} : { anchor: "index" };

export default function IndexLayout() {
  const { settings } = useSettings();
  const { t } = useTranslation();
  const appSidebar = useAppSidebar();

  const pageAnimation = appSidebar ? LIBRARY_PAGE_ANIMATION : null;

  if (!settings?.libraryOptions) return null;

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name='index'
        options={{
          headerShown: !Platform.isTV,
          headerTitle: t("tabs.library"),
          headerBlurEffect: "none",
          headerTransparent: Platform.OS === "ios",
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name='[libraryId]'
        options={{
          ...pageAnimation,
          title: "",
          headerShown: !Platform.isTV,
          headerBlurEffect: "none",
          headerTransparent: Platform.OS === "ios",
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name='books/[libraryId]'
        options={{
          ...pageAnimation,
          title: "",
          headerShown: !Platform.isTV,
          headerBlurEffect: "none",
          headerTransparent: Platform.OS === "ios",
          headerShadowVisible: false,
        }}
      />
      {/* Their own stacks: only how they come in is set here. */}
      <Stack.Screen
        name='audiobooks/[libraryId]'
        options={{ ...pageAnimation }}
      />
      <Stack.Screen name='music/[libraryId]' options={{ ...pageAnimation }} />
      <Stack.Screen
        name='upcoming'
        options={{
          title: t("upcoming.title"),
          headerShown: !Platform.isTV,
          headerBlurEffect: "none",
          headerTransparent: Platform.OS === "ios",
          headerShadowVisible: false,
        }}
      />
      {Object.entries(nestedTabPageScreenOptions).map(([name, options]) => (
        <Stack.Screen key={name} name={name} options={options} />
      ))}
      {Object.entries(watchlistSheetScreenOptions(t)).map(([name, options]) => (
        <Stack.Screen key={name} name={name} options={options} />
      ))}
      <Stack.Screen
        name='collections/[collectionId]'
        options={{
          title: "",
          headerShown: !Platform.isTV,
          headerBlurEffect: "none",
          headerTransparent: Platform.OS === "ios",
          headerShadowVisible: false,
        }}
      />
    </Stack>
  );
}
