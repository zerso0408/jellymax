import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { Dimensions, Platform } from "react-native";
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
    const { listWidth } = jest
      .requireActual("@/hooks/useLibraryPane")
      .useLibraryPane();
    return (
      <View>
        {listHeader}
        <Text testID='library-page'>{JSON.stringify(params)}</Text>
        <Text testID='pane-width'>{String(listWidth)}</Text>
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

describe("in a browser or desktop window", () => {
  const openAt = async (width: number) => {
    jest.replaceProperty(Platform, "OS", "web" as never);
    const window = { width, height: 800, scale: 1, fontScale: 1 };
    jest.spyOn(Dimensions, "get").mockReturnValue(window);
    await renderBrowser([MOVIES, COLLECTIONS]);
    await screen.findByRole("button", { name: "Movies" });
  };
  afterEach(() => jest.restoreAllMocks());

  test("the libraries stand in a sidebar, which stays beside the full list", async () => {
    await openAt(1280);
    expect(screen.getByTestId("library-sidebar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Collections" }));

    expect(screen.getByTestId("library-sidebar")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Collections" })).toBeSelected();
    expect(screen.getByTestId("library-page")).toHaveTextContent(
      JSON.stringify({ libraryId: "boxsets-1" }),
    );
    // The grid is told what the sidebar leaves it.
    expect(screen.getByTestId("pane-width")).toHaveTextContent("1038");
  });

  test("folds to its icons and gives the list the room", async () => {
    await openAt(1280);
    await fireEvent.press(screen.getByRole("button", { name: "Collections" }));

    await fireEvent.press(
      screen.getByRole("button", { name: "library.sidebar.collapse" }),
    );

    expect(
      within(screen.getByTestId("library-sidebar")).queryByText("Movies"),
    ).toBeNull();
    // Still there to pick, by its icon.
    expect(screen.getByRole("button", { name: "Movies" })).toBeTruthy();
    expect(screen.getByTestId("pane-width")).toHaveTextContent("1209");

    await fireEvent.press(
      screen.getByRole("button", { name: "library.sidebar.expand" }),
    );
    expect(screen.getByTestId("pane-width")).toHaveTextContent("1038");
  });

  test("a narrow window keeps the bar", async () => {
    await openAt(600);
    expect(screen.queryByTestId("library-sidebar")).toBeNull();
  });
});

test("a phone or tablet keeps the bar", async () => {
  await renderBrowser([MOVIES]);
  await screen.findByRole("button", { name: "Movies" });
  expect(screen.queryByTestId("library-sidebar")).toBeNull();
});
