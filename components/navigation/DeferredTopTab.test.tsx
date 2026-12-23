import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { TOP_TAB_DEFER_MS } from "@/constants/TopTabs";
import { DeferredTopTab } from "./DeferredTopTab";

const navigation = (focused: boolean) => {
  const listeners = new Set<() => void>();
  return {
    isFocused: () => focused,
    addListener: (_event: "focus", listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    focus: () => {
      for (const listener of listeners) listener();
    },
  };
};

const renderTab = (nav: ReturnType<typeof navigation>) =>
  render(
    <DeferredTopTab navigation={nav as never}>
      <Text>content</Text>
    </DeferredTopTab>,
  );

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("the tab on screen is built at once", async () => {
  await renderTab(navigation(true));
  expect(screen.getByText("content")).toBeTruthy();
});

// Built with the page, the hidden tabs held it back for half a second.
test("a hidden tab waits, then builds", async () => {
  await renderTab(navigation(false));
  expect(screen.queryByText("content")).toBeNull();
  await act(() => jest.advanceTimersByTime(TOP_TAB_DEFER_MS));
  expect(screen.getByText("content")).toBeTruthy();
});

test("a hidden tab pressed builds at once", async () => {
  const nav = navigation(false);
  await renderTab(nav);
  await act(() => nav.focus());
  expect(screen.getByText("content")).toBeTruthy();
});
