import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { Dimensions, Platform, Text } from "react-native";
import { router } from "@/test-utils/expoRouter";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { LibrarySidebarFrame } from "./LibrarySidebar";

// The page's own stack navigation: what the sidebar asks of its header.
let mockRoutesBelow: string[] = [];
const mockSetOptions = jest.fn();
jest.mock("expo-router", () => {
  const actual = jest.requireActual("@/test-utils/expoRouterModule");
  const navigation = {
    setOptions: (options: object) => mockSetOptions(options),
    getState: () => ({
      index: mockRoutesBelow.length,
      routes: [...mockRoutesBelow, "here"].map((name) => ({ name })),
    }),
  };
  return { ...actual, useNavigation: () => navigation };
});
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/utils/atoms/settings", () =>
  jest.requireActual("@/test-utils/settings").makeSettingsModule({}),
);
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));

const library = (Id: string, Name: string, CollectionType: string) => ({
  Id,
  Name,
  CollectionType,
  Type: "CollectionFolder",
});

/** The sidebar as it stands beside the music library's page. */
const renderBesideMusic = async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews\?/).reply(200, {
    Items: [
      library("movies-1", "Movies", "movies"),
      library("music-1", "Music", "music"),
      library("books-1", "Books", "books"),
    ],
  });
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1" });
  // Nothing collected: the timer for it keeps Jest from exiting.
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <LibrarySidebarFrame selectedId='music-1'>
          <Text>page</Text>
        </LibrarySidebarFrame>
      </JotaiProvider>
    </QueryClientProvider>,
  );
  return store;
};

beforeEach(() => {
  jest.replaceProperty(Platform, "OS", "web" as never);
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 1280, height: 800, scale: 1, fontScale: 1 });
});
afterEach(() => {
  mockRoutesBelow = [];
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("stands beside the page, its library picked", async () => {
  await renderBesideMusic();
  expect(await screen.findByRole("button", { name: "Music" })).toBeSelected();
  expect(screen.getByText("page")).toBeTruthy();
});

test("another library with a page of its own takes this one's place", async () => {
  await renderBesideMusic();
  await fireEvent.press(await screen.findByRole("button", { name: "Books" }));
  expect(router.replace).toHaveBeenCalledWith(
    "/(auth)/(tabs)/(libraries)/books/books-1",
    undefined,
  );
});

test("a movie library goes back to the tab's page, showing it", async () => {
  const store = await renderBesideMusic();
  await fireEvent.press(await screen.findByRole("button", { name: "Movies" }));
  expect(store.get(selectedLibraryIdAtom)).toBe("movies-1");
  expect(router.dismissTo).toHaveBeenCalledWith("/(auth)/(tabs)/(libraries)");
});

test("on a wide iPad the app's sidebar lists the libraries: the page stands alone", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  mockRoutesBelow = ["index"];
  await renderBesideMusic();
  expect(screen.queryByTestId("library-sidebar")).toBeNull();
  expect(screen.queryByRole("button", { name: "Movies" })).toBeNull();
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
    headerTitle: "",
  });
  Object.defineProperty(Platform, "isPad", {
    value: undefined,
    configurable: true,
  });
});

test("opened from the tab's page, its header drops the back button", async () => {
  mockRoutesBelow = ["index"];
  await renderBesideMusic();
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
  });
});

test("on an iPad its header drops the title, its own row there", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  mockRoutesBelow = ["index"];
  await renderBesideMusic();
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
    headerTitle: "",
  });
  await screen.unmount();
  // Gone with the sidebar: the header gets both back.
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: true,
    headerTitle: undefined,
  });
  Object.defineProperty(Platform, "isPad", {
    value: undefined,
    configurable: true,
  });
});

test("opened from elsewhere (Home's See all), it keeps its way back", async () => {
  mockRoutesBelow = ["index", "items/page"];
  await renderBesideMusic();
  expect(mockSetOptions).not.toHaveBeenCalled();
});
