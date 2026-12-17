import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import {
  nestedTabPageScreenOptions,
  stackScreenOptions,
  tvTabIndexScreenOptions,
} from "@/components/stacks/NestedTabPageStack";

// The Favorites tab of the TV bar (utils/tvTabs.ts), and of a phone bar the
// user put it in (utils/phoneTabs.ts). The pages it opens, such
// as an item, come from the shared group and stay in this tab.
export default function TVFavoritesLayout() {
  const { t } = useTranslation();

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name='index'
        options={
          Platform.isTV
            ? tvTabIndexScreenOptions
            : {
                // A phone tab the user put in the bar: titled as the page
                // is in More.
                headerShown: true,
                headerTitle: t("tabs.favorites"),
                headerBlurEffect: "none",
                headerTransparent: Platform.OS === "ios",
                headerShadowVisible: false,
              }
        }
      />
      {Object.entries(nestedTabPageScreenOptions).map(([name, options]) => (
        <Stack.Screen key={name} name={name} options={options} />
      ))}
    </Stack>
  );
}
