import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { router } from "@/test-utils/expoRouter";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { LibraryList } from "./LibraryList";

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/utils/atoms/settings", () =>
  jest
    .requireActual("@/test-utils/settings")
    .makeSettingsModule({ hiddenLibraries: ["hidden-1"] }),
);
// Music and books go through the item router, whose action sheet reaches the
// downloads and their native module.
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));

const view = (Id: string, Name: string, CollectionType: string) => ({
  Id,
  Name,
  Type: "CollectionFolder",
  CollectionType,
});

const renderList = async (views: object[]) => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews\?/).reply(200, { Items: views });
  api.mock.onGet(/\/Items/).reply(200, {});
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1" });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <LibraryList />
      </JotaiProvider>
    </QueryClientProvider>,
  );
};

afterEach(() => jest.clearAllMocks());

test("lists every library but the hidden ones, one under the other", async () => {
  await renderList([
    view("movies-1", "Movies", "movies"),
    view("hidden-1", "Hidden", "movies"),
    view("music-1", "Music", "music"),
  ]);

  expect(await screen.findByRole("button", { name: "Movies" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Music" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Hidden" })).toBeNull();
});

test("a library opens its own page, music its own screen", async () => {
  await renderList([
    view("movies-1", "Movies", "movies"),
    view("music-1", "Music", "music"),
  ]);

  await fireEvent.press(await screen.findByRole("button", { name: "Movies" }));
  expect(router.push).toHaveBeenLastCalledWith(
    "/(auth)/(tabs)/(libraries)/movies-1",
  );

  await fireEvent.press(screen.getByRole("button", { name: "Music" }));
  expect(router.push).toHaveBeenLastCalledWith(
    expect.stringContaining("/(auth)/(tabs)/(libraries)/music/music-1"),
  );
});

test("says at the bottom how many libraries are hidden, and opens the setting", async () => {
  await renderList([
    view("movies-1", "Movies", "movies"),
    view("hidden-1", "Hidden", "movies"),
  ]);

  await fireEvent.press(await screen.findByText("library.hidden_hint"));
  expect(router.push).toHaveBeenLastCalledWith(
    "/settings/appearance/hide-libraries/page",
  );
});

test("shows no hint when nothing is hidden", async () => {
  await renderList([view("movies-1", "Movies", "movies")]);

  expect(await screen.findByRole("button", { name: "Movies" })).toBeTruthy();
  expect(screen.queryByText("library.hidden_hint")).toBeNull();
});
