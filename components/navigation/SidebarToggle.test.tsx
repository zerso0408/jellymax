import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { Dimensions, Platform, Text } from "react-native";
import { APP_SIDEBAR_HIDDEN_KEY } from "@/constants/WebSidebar";
import {
  appSidebarHiddenAtom,
  sidebarToggleSpotsAtom,
} from "@/utils/atoms/webSidebar";
import { storage } from "@/utils/mmkv";
import {
  FloatingSidebarToggle,
  SidebarHideButton,
  useAppSidebarHidden,
  useSidebarToggleSpot,
} from "./SidebarToggle";

let mockFocused = true;
jest.mock("expo-router", () => {
  const { useEffect } = require("react");
  return {
    // Runs while the screen is focused, as expo-router's does.
    useFocusEffect: (callback: () => undefined | (() => void)) => {
      useEffect(() => (mockFocused ? callback() : undefined), [callback]);
    },
  };
});

const withStore = (store = createStore()) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <JotaiProvider store={store}>{children}</JotaiProvider>
  );
  return { store, wrapper };
};

const onWidePad = () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 1316, height: 915, scale: 2, fontScale: 1 });
};

afterEach(() => {
  jest.restoreAllMocks();
  mockFocused = true;
  // Kept across starts, so across specs too.
  storage.remove(APP_SIDEBAR_HIDDEN_KEY);
  Object.defineProperty(Platform, "isPad", {
    value: undefined,
    configurable: true,
  });
});

test("the sidebar's button puts it away", async () => {
  const { store, wrapper } = withStore();
  await render(<SidebarHideButton />, { wrapper });
  await fireEvent.press(
    screen.getByRole("button", { name: "common.collapse_sidebar" }),
  );
  expect(store.get(appSidebarHiddenAtom)).toBe(true);
});

const Spot = ({ free }: { free?: boolean }) => {
  useSidebarToggleSpot(free);
  return null;
};

test("the floating button shows only while put away and the corner is free", async () => {
  const { store, wrapper } = withStore();
  await render(
    <>
      <Spot />
      <FloatingSidebarToggle />
    </>,
    { wrapper },
  );
  // Shown: nothing put away yet.
  expect(screen.queryByTestId("app-sidebar-show")).toBeNull();

  store.set(appSidebarHiddenAtom, true);
  await fireEvent.press(await screen.findByTestId("app-sidebar-show"));
  expect(store.get(appSidebarHiddenAtom)).toBe(false);
});

test("a screen with a back button, or out of focus, leaves the corner to it", async () => {
  const { store, wrapper } = withStore();
  store.set(appSidebarHiddenAtom, true);
  const { rerender } = await render(
    <>
      <Spot free={false} />
      <FloatingSidebarToggle />
    </>,
    { wrapper },
  );
  expect(screen.queryByTestId("app-sidebar-show")).toBeNull();

  mockFocused = false;
  await rerender(
    <>
      <Spot />
      <FloatingSidebarToggle />
    </>,
  );
  expect(store.get(sidebarToggleSpotsAtom)).toBe(0);
  expect(screen.queryByTestId("app-sidebar-show")).toBeNull();
});

test("a free corner given back on blur leaves no count behind", async () => {
  const { store, wrapper } = withStore();
  await render(<Spot />, { wrapper });
  expect(store.get(sidebarToggleSpotsAtom)).toBe(1);
  await screen.unmount();
  expect(store.get(sidebarToggleSpotsAtom)).toBe(0);
});

const Hidden = () => (
  <Text testID='hidden'>{String(useAppSidebarHidden())}</Text>
);

test("put away counts only where the app's sidebar could show", async () => {
  const { store, wrapper } = withStore();
  store.set(appSidebarHiddenAtom, true);
  await render(<Hidden />, { wrapper });
  // Not an iPad: the tab bar, so nothing is put away.
  expect(screen.getByTestId("hidden")).toHaveTextContent("false");
  await screen.unmount();

  onWidePad();
  await render(<Hidden />, { wrapper });
  expect(screen.getByTestId("hidden")).toHaveTextContent("true");
});
