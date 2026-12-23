import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { APP_SIDEBAR_MORE_PAGE_DELAY_MS } from "@/constants/WebSidebar";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { AppSidebar } from "./AppSidebar";

let mockSegments: string[] = ["(auth)", "(tabs)", "(home)"];
const mockNavigate = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouter").expoRouterModule,
  useSegments: () => mockSegments,
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ navigate: mockNavigate, push: mockPush }),
}));
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/utils/atoms/settings", () =>
  jest.requireActual("@/test-utils/settings").makeSettingsModule({}),
);
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));
jest.mock("@/hooks/useKidsMode", () => ({ useKidsMode: () => false }));
jest.mock("@/hooks/useMenuLinks", () => ({
  useMenuLinks: () => ({ data: [] }),
}));
jest.mock("@/hooks/useOpenCustomLink", () => ({
  useOpenCustomLink: () => jest.fn(),
}));
// Its sheet has a spec of its own, QuickConnect.test.tsx.
jest.mock("@/components/settings/QuickConnect", () => ({
  QuickConnect: ({
    renderTrigger,
  }: {
    renderTrigger: (open: () => void) => React.ReactNode;
  }) => renderTrigger(() => {}),
}));

const library = (Id: string, Name: string, CollectionType: string) => ({
  Id,
  Name,
  CollectionType,
  Type: "CollectionFolder",
});

const renderSidebar = async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews\?/).reply(200, {
    Items: [
      library("movies-1", "Movies", "movies"),
      library("music-1", "Music", "music"),
    ],
  });
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1", Name: "Ada" });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <AppSidebar />
      </JotaiProvider>
    </QueryClientProvider>,
  );
  return store;
};

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  mockSegments = ["(auth)", "(tabs)", "(home)"];
});

test("lists the tabs and every library, the tab on screen picked", async () => {
  await renderSidebar();
  expect(await screen.findByRole("button", { name: "Movies" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Music" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "tabs.home" })).toBeSelected();
  expect(
    screen.getByRole("button", { name: "tabs.search" }),
  ).not.toBeSelected();
});

test("a library the tab shows is picked in place, one with a screen opens it", async () => {
  const store = await renderSidebar();
  await fireEvent.press(await screen.findByRole("button", { name: "Movies" }));
  expect(store.get(selectedLibraryIdAtom)).toBe("movies-1");
  expect(mockNavigate).toHaveBeenLastCalledWith("/(auth)/(tabs)/(libraries)");

  await fireEvent.press(screen.getByRole("button", { name: "Music" }));
  expect(mockNavigate).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(libraries)/music/music-1",
  );
});

test("on the Libraries tab's page the library shown is the one picked", async () => {
  mockSegments = ["(auth)", "(tabs)", "(libraries)"];
  await renderSidebar();
  expect(await screen.findByRole("button", { name: "Movies" })).toBeSelected();
  expect(screen.getByRole("button", { name: "tabs.home" })).not.toBeSelected();
});

test("a page of the More tab opens from the tab's root, which a first visit needs", async () => {
  jest.useFakeTimers();
  await renderSidebar();
  await fireEvent.press(screen.getByRole("button", { name: "tabs.settings" }));
  expect(mockNavigate).toHaveBeenLastCalledWith("/(auth)/(tabs)/(more)");
  await act(() => jest.advanceTimersByTime(APP_SIDEBAR_MORE_PAGE_DELAY_MS));
  expect(mockNavigate).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(more)/settings",
  );
});

test("a settings page picks Settings", async () => {
  mockSegments = ["(auth)", "(tabs)", "(more)", "settings"];
  await renderSidebar();
  expect(screen.getByRole("button", { name: "tabs.settings" })).toBeSelected();
  expect(
    screen.getByRole("button", { name: "tabs.favorites" }),
  ).not.toBeSelected();
});
