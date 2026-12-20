import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { router } from "@/test-utils/expoRouter";
import { makeApi } from "@/test-utils/jellyfinApi";
import { stubReactNative } from "@/test-utils/reactNative";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { LibraryBrowser } from "./LibraryBrowser";

// Android draws the app's own segments; iOS the system's.
stubReactNative({ OS: "android" });

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/utils/atoms/settings", () =>
  jest
    .requireActual("@/test-utils/settings")
    .makeSettingsModule({ hiddenLibraries: ["hidden-1"] }),
);
// The bar routes music and books through the item router, whose action
// sheet reaches the downloads and their native module.
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));
// The full list is the route's page, with its own spec: here it shows what it
// was handed.
jest.mock("@/app/(auth)/(tabs)/(libraries)/[libraryId]", () => ({
  LibraryPage: ({
    params,
    listHeader,
  }: {
    params: object;
    listHeader: React.ReactNode;
  }) => {
    const { Text, View } = require("react-native");
    return (
      <View>
        {listHeader}
        <Text testID='library-page'>{JSON.stringify(params)}</Text>
      </View>
    );
  },
}));
// A row is Home's, with its own spec: here it shows its title, a button
// when the title opens the row.
jest.mock("@/components/home/InfiniteScrollingCollectionList", () => ({
  InfiniteScrollingCollectionList: ({
    title,
    onPressTitle,
    onPressSeeAll,
  }: {
    title: string;
    onPressTitle?: () => void;
    onPressSeeAll?: () => void;
  }) => {
    const { Text, TouchableOpacity, View } = require("react-native");
    return (
      <View>
        {onPressTitle ? (
          <TouchableOpacity onPress={onPressTitle}>
            <Text>{`open ${title}`}</Text>
          </TouchableOpacity>
        ) : (
          <Text>{title}</Text>
        )}
        {onPressSeeAll && <Text>{`see all ${title}`}</Text>}
      </View>
    );
  },
}));

const MOVIES = {
  Id: "movies-1",
  Name: "Movies",
  Type: "CollectionFolder",
  CollectionType: "movies",
};
const COLLECTIONS = {
  Id: "boxsets-1",
  Name: "Collections",
  Type: "CollectionFolder",
  CollectionType: "boxsets",
};
const MUSIC = {
  Id: "music-1",
  Name: "Music",
  Type: "CollectionFolder",
  CollectionType: "music",
};
const HIDDEN = {
  Id: "hidden-1",
  Name: "Hidden",
  Type: "CollectionFolder",
  CollectionType: "movies",
};

const renderBrowser = async (views: object[]) => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews\?/).reply(200, { Items: views });
  api.mock.onGet(/\/Items/).reply(200, { Items: [], TotalRecordCount: 0 });
  api.mock
    .onGet(/\/Genres/)
    .reply(200, { Items: [{ Id: "genre-1", Name: "Action" }] });
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1" });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <LibraryBrowser />
      </JotaiProvider>
    </QueryClientProvider>,
  );
};

afterEach(() => jest.clearAllMocks());

test("shows every library but the hidden ones in the bar, the first one picked", async () => {
  await renderBrowser([MUSIC, MOVIES, HIDDEN, COLLECTIONS]);

  expect(await screen.findByRole("button", { name: "Movies" })).toBeSelected();
  expect(screen.getByRole("button", { name: "Music" })).not.toBeSelected();
  expect(screen.getByRole("button", { name: "Collections" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Hidden" })).toBeNull();
});

test("opens a movie library on its overview rows", async () => {
  await renderBrowser([MOVIES]);

  expect(await screen.findByText("open home.recently_added")).toBeTruthy();
  expect(
    screen.getByRole("tab", { name: "library.overview.title" }),
  ).toBeSelected();
  expect(screen.queryByTestId("library-page")).toBeNull();
});

test("All shows the library's full list under the bar", async () => {
  await renderBrowser([MOVIES]);

  await fireEvent.press(
    await screen.findByRole("tab", { name: "library.overview.all" }),
  );

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "movies-1" }),
  );
  // The bar and the switch stay above the list.
  expect(screen.getByRole("button", { name: "Movies" })).toBeTruthy();
  expect(
    screen.getByRole("tab", { name: "library.overview.all" }),
  ).toBeSelected();
});

test("a row's title opens the full list in that row's order", async () => {
  await renderBrowser([MOVIES]);

  await fireEvent.press(await screen.findByText("open home.recently_added"));
  // An arrow on the title, no See all beside it.
  expect(screen.queryByText(/^see all /)).toBeNull();

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({
      libraryId: "movies-1",
      sortBy: "DateCreated",
      sortOrder: "Descending",
    }),
  );
});

test("a library without rows shows its full list alone, with no switch", async () => {
  await renderBrowser([MOVIES, COLLECTIONS]);

  await fireEvent.press(
    await screen.findByRole("button", { name: "Collections" }),
  );

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "boxsets-1" }),
  );
  expect(
    screen.queryByRole("tab", { name: "library.overview.all" }),
  ).toBeNull();
});

test("music opens its own screen and leaves the picked library as it was", async () => {
  await renderBrowser([MOVIES, MUSIC]);

  await fireEvent.press(await screen.findByRole("button", { name: "Music" }));

  expect(router.push).toHaveBeenCalledWith(
    expect.stringContaining("/(auth)/(tabs)/(libraries)/music/music-1"),
  );
  expect(screen.getByRole("button", { name: "Movies" })).toBeSelected();
});

test("a genre opens the full list filtered to it", async () => {
  await renderBrowser([MOVIES]);

  expect(await screen.findByText("library.filters.genres")).toBeTruthy();
  await fireEvent.press(await screen.findByText("Action"));

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "movies-1", genre: "Action" }),
  );
});

test("the bar stays where it was scrolled when a library opens under it", async () => {
  await renderBrowser([MOVIES, MUSIC, COLLECTIONS]);

  await fireEvent.scroll(await screen.findByTestId("library-bar"), {
    nativeEvent: { contentOffset: { x: 240, y: 0 } },
  });
  // The list under the bar is built anew for the library picked.
  await fireEvent.press(screen.getByRole("button", { name: "Collections" }));

  expect(screen.getByTestId("library-page")).toBeTruthy();
  expect(screen.getByTestId("library-bar")).toHaveProp("contentOffset", {
    x: 240,
    y: 0,
  });
});
