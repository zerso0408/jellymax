import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { APP_SIDEBAR_MORE_PAGE_DELAY_MS } from "@/constants/WebSidebar";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { AppSidebar } from "./AppSidebar";

let mockParams: { libraryId?: string } = {};
let mockSegments: string[] = ["(auth)", "(tabs)", "(home)"];
const mockNavigate = jest.fn();
const mockPush = jest.fn();
const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouter").expoRouterModule,
  useSegments: () => mockSegments,
  useGlobalSearchParams: () => mockParams,
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({
    navigate: mockNavigate,
    push: mockPush,
    dismissTo: mockDismissTo,
  }),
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

const renderSidebar = async ({
  more = [],
  seed,
}: {
  more?: ReturnType<typeof library>[];
  seed?: (client: QueryClient) => void;
} = {}) => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews\?/).reply(200, {
    Items: [
      library("movies-1", "Movies", "movies"),
      library("music-1", "Music", "music"),
      ...more,
    ],
  });
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1", Name: "Ada" });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  });
  seed?.(client);
  const tree = () => (
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <AppSidebar />
      </JotaiProvider>
    </QueryClientProvider>
  );
  const view = await render(tree());
  return Object.assign(store, { rerender: () => view.rerender(tree()) });
};

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  mockSegments = ["(auth)", "(tabs)", "(home)"];
  mockParams = {};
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

// Downloads is a page of Home's tab, and the sidebar picked Home for it.
test("on the downloads page Downloads is picked, not Home", async () => {
  mockSegments = ["(auth)", "(tabs)", "(home)", "downloads"];
  await renderSidebar();
  expect(
    await screen.findByRole("button", {
      name: "home.downloads.downloads_title",
    }),
  ).toBeSelected();
  expect(screen.getByRole("button", { name: "tabs.home" })).not.toBeSelected();
});

test("a library the tab shows is picked in place, one with a screen opens it", async () => {
  const store = await renderSidebar();
  await fireEvent.press(await screen.findByRole("button", { name: "Movies" }));
  expect(store.get(selectedLibraryIdAtom)).toBe("movies-1");
  expect(mockDismissTo).toHaveBeenLastCalledWith("/(auth)/(tabs)/(libraries)");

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
  expect(mockDismissTo).toHaveBeenLastCalledWith("/(auth)/(tabs)/(more)");
  await act(() => jest.advanceTimersByTime(APP_SIDEBAR_MORE_PAGE_DELAY_MS));
  expect(mockNavigate).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(more)/settings",
  );
});

// The router still answers the music library's id there: Music was picked on a
// series opened from Shows.
test("a page over a library keeps that library picked, and leads back to it", async () => {
  mockSegments = ["(auth)", "(tabs)", "(libraries)"];
  mockParams = { libraryId: "music-1" };
  const { rerender } = await renderSidebar();
  await screen.findByRole("button", { name: "Movies" });
  mockSegments = ["(auth)", "(tabs)", "(libraries)", "series", "[id]"];
  await rerender();
  expect(screen.getByRole("button", { name: "Movies" })).toBeSelected();
  expect(screen.getByRole("button", { name: "Music" })).not.toBeSelected();

  await fireEvent.press(screen.getByRole("button", { name: "Music" }));
  expect(mockNavigate).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(libraries)/music/music-1",
  );
});

// `navigate` put another page over the open one at every press, and each of
// them stayed mounted.
test("an entry clears what lies over the tab's page", async () => {
  mockSegments = ["(auth)", "(tabs)", "(home)", "items", "page"];
  const { rerender } = await renderSidebar();
  await fireEvent.press(screen.getByRole("button", { name: "tabs.home" }));
  expect(mockDismissTo).toHaveBeenLastCalledWith("/(auth)/(tabs)/(home)");

  mockSegments = ["(auth)", "(tabs)", "(more)", "sessions"];
  await rerender();
  await fireEvent.press(screen.getByRole("button", { name: "tabs.settings" }));
  expect(mockDismissTo).toHaveBeenLastCalledWith("/(auth)/(tabs)/(more)");
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(more)/settings",
  );
});

// Through the e-book page, which then gave way to the audiobooks, one press
// built both pages.
test("a books library of audiobooks opens on them at once", async () => {
  await renderSidebar({
    more: [library("books-1", "Audiobooks", "books")],
    seed: (client) =>
      client.setQueryData(["books", "kinds", "books-1"], {
        books: 0,
        audiobooks: 12,
      }),
  });
  await fireEvent.press(
    await screen.findByRole("button", { name: "Audiobooks" }),
  );
  expect(mockNavigate).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(libraries)/audiobooks/books-1",
  );
});

// `navigate` from Home built the library again over the one still open in its
// tab: the page came up late, with a back button to itself.
test("back from another tab, the library open in its own tab is shown again", async () => {
  mockSegments = ["(auth)", "(tabs)", "(libraries)", "music", "[libraryId]"];
  mockParams = { libraryId: "music-1" };
  const { rerender } = await renderSidebar();
  await screen.findByRole("button", { name: "Music" });
  mockSegments = ["(auth)", "(tabs)", "(home)"];
  await rerender();

  await fireEvent.press(screen.getByRole("button", { name: "Music" }));
  expect(mockDismissTo).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(libraries)/music/music-1",
  );
  expect(mockNavigate).not.toHaveBeenCalled();
});

test("a settings page picks Settings", async () => {
  mockSegments = ["(auth)", "(tabs)", "(more)", "settings"];
  await renderSidebar();
  expect(screen.getByRole("button", { name: "tabs.settings" })).toBeSelected();
  expect(
    screen.getByRole("button", { name: "tabs.favorites" }),
  ).not.toBeSelected();
});
