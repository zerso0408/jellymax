import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { Dimensions, Platform } from "react-native";
import { router } from "@/test-utils/expoRouter";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { LibrarySidebarHome } from "./LibrarySidebarHome";

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/utils/atoms/settings", () =>
  jest.requireActual("@/test-utils/settings").makeSettingsModule({}),
);
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));
// The library's own page has its spec: here it says which library it shows.
jest.mock("@/app/(auth)/(tabs)/(libraries)/[libraryId]", () => ({
  LibraryPage: () => null,
}));
jest.mock("./LibraryHome", () => ({
  LibraryHome: ({ libraryId }: { libraryId: string }) => {
    const { Text } = require("react-native");
    return <Text testID='library-home'>{libraryId}</Text>;
  },
}));

const library = (Id: string, Name: string, CollectionType: string) => ({
  Id,
  Name,
  CollectionType,
  Type: "CollectionFolder",
});

const renderTab = async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews\?/).reply(200, {
    Items: [
      library("music-1", "Music", "music"),
      library("movies-1", "Movies", "movies"),
      library("shows-1", "Shows", "tvshows"),
    ],
  });
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1" });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <LibrarySidebarHome />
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
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("opens on the first library this page shows, not on music", async () => {
  await renderTab();
  expect(await screen.findByTestId("library-home")).toHaveTextContent(
    "movies-1",
  );
  expect(screen.getByRole("button", { name: "Movies" })).toBeSelected();
});

test("another library takes its place beside the sidebar", async () => {
  const store = await renderTab();
  await fireEvent.press(await screen.findByRole("button", { name: "Shows" }));
  expect(store.get(selectedLibraryIdAtom)).toBe("shows-1");
  expect(screen.getByTestId("library-home")).toHaveTextContent("shows-1");
  expect(router.push).not.toHaveBeenCalled();
});

test("music opens its own screen", async () => {
  await renderTab();
  await fireEvent.press(await screen.findByRole("button", { name: "Music" }));
  expect(router.push).toHaveBeenCalledWith(
    "/(auth)/(tabs)/(libraries)/music/music-1",
  );
  expect(screen.getByTestId("library-home")).toHaveTextContent("movies-1");
});
