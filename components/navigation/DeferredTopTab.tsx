import { type ReactNode, useEffect, useState } from "react";
import { View } from "react-native";
import { TOP_TAB_DEFER_MS } from "@/constants/TopTabs";

interface TabNavigation {
  isFocused: () => boolean;
  addListener: (event: "focus", listener: () => void) => () => void;
}

/**
 * A top tab's content, built once the tab is looked at or a moment after the
 * page opened. The tabs themselves stay mounted at once (`lazy: false`, see
 * topTabs.test.ts): only what they draw waits.
 */
export const DeferredTopTab = ({
  navigation,
  children,
}: {
  navigation: TabNavigation;
  children: ReactNode;
}) => {
  const [built, setBuilt] = useState(() => navigation.isFocused());
  useEffect(() => {
    if (built) return;
    const build = () => setBuilt(true);
    const unsubscribe = navigation.addListener("focus", build);
    const timer = setTimeout(build, TOP_TAB_DEFER_MS);
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [built, navigation]);
  return built ? (
    children
  ) : (
    <View style={{ flex: 1, backgroundColor: "black" }} />
  );
};

/** For a top tab navigator's `screenLayout`. */
export const deferredTopTabLayout = ({
  navigation,
  children,
}: {
  navigation: TabNavigation;
  children: ReactNode;
}) => <DeferredTopTab navigation={navigation}>{children}</DeferredTopTab>;
