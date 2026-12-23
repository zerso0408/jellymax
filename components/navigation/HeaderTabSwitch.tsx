import type TopTabs from "expo-router/js-top-tabs";
import { type ComponentProps, useEffect } from "react";
import { LibraryModeSwitch } from "@/components/library/LibraryModeSwitch";
import { LIBRARY_HEADER_SEGMENT_WIDTH } from "@/constants/LibraryOverview";

/** What the top tabs hand their bar. */
type TopTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof TopTabs>["tabBar"]>
>[0];

/**
 * A library's top tabs (music, audiobooks) beside the app's sidebar: the
 * library's glass switch in the header, as Movies and Series have theirs, in
 * place of the row of tabs under it. Drawn through the header, so the bar itself is empty.
 */
export const HeaderTabSwitch: React.FC<TopTabBarProps> = ({
  state,
  descriptors,
  navigateToTab,
}) => {
  const segments = state.routes.map((route) => ({
    key: route.name,
    label: String(descriptors[route.key]?.options.title ?? route.name),
  }));
  const current = state.routes[state.index];
  const selected = current?.name;
  // A tab's own navigation: its parent is the stack around the tabs.
  const navigation = current ? descriptors[current.key]?.navigation : undefined;

  useEffect(() => {
    // The stack screen this navigator stands in owns the header.
    const stack = navigation?.getParent();
    stack?.setOptions({
      headerTitle: () => (
        <LibraryModeSwitch
          compact
          inHeader
          width={segments.length * LIBRARY_HEADER_SEGMENT_WIDTH}
          segments={segments}
          selected={selected}
          onSelect={(name) => {
            const route = state.routes.find((r) => r.name === name);
            if (route) navigateToTab(route.key);
          }}
        />
      ),
    });
  });
  useEffect(
    () => () => navigation?.getParent()?.setOptions({ headerTitle: "" }),
    [navigation],
  );

  return null;
};
