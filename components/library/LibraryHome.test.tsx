import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { Text, View } from "react-native";
import { makeApi } from "@/test-utils/jellyfinApi";
import { stubReactNative } from "@/test-utils/reactNative";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { LibraryHome } from "./LibraryHome";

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
// The genre cards reach the item action sheet, the downloads and their
// native module.
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));
// The header's shuffle and suggestion reach the player; here only their
// buttons matter.
jest.mock("@/hooks/useLibraryPlayQueue", () => ({
  useLibraryPlayQueue: () => ({ shuffle: jest.fn(), isStarting: false }),
}));
jest.mock("@/hooks/useSuggestion", () => ({
  useSuggestion: () => ({ suggest: jest.fn(), isLoading: false }),
}));
// The header's options, kept so a spec can draw its title as the header would.
const mockSetOptions = jest.fn();
const mockNavigation = {
  setOptions: mockSetOptions,
  addListener: () => () => {},
};
jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouter").expoRouterModule,
  useNavigation: () => mockNavigation,
}));
let mockAppSidebar = false;
jest.mock("@/hooks/useSidebarPane", () => ({
  useSidebarPane: () => ({ appSidebar: mockAppSidebar }),
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: jest.fn() }),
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

// The full list is the route's page, with its own spec: here it shows what it
// was handed.
const renderList = ({
  params,
  listHeader,
}: {
  params: object;
  listHeader?: React.ReactNode;
}) => (
  <View>
    {listHeader}
    <Text testID='library-page'>{JSON.stringify(params)}</Text>
  </View>
);

const renderHome = async (library: { Id: string }) => {
  const api = makeApi();
  api.mock.onGet(new RegExp(`/Items/${library.Id}`)).reply(200, library);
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
        <LibraryHome libraryId={library.Id} renderList={renderList} />
      </JotaiProvider>
    </QueryClientProvider>,
  );
};

afterEach(() => {
  jest.clearAllMocks();
  mockAppSidebar = false;
});

/** The header title the page set last, drawn. */
const headerTitle = () => {
  const options = mockSetOptions.mock.calls
    .map(([o]) => o)
    .filter((o) => "headerTitle" in o);
  const last = options.at(-1)?.headerTitle;
  return typeof last === "function" ? last() : last;
};

test("beside the iPad's sidebar the switch stands in the header", async () => {
  mockAppSidebar = true;
  await renderHome(MOVIES);
  expect(await screen.findByText("open home.recently_added")).toBeTruthy();

  // Not on the page...
  expect(screen.queryByRole("tab")).toBeNull();
  // ...but in the header, where it switches the page.
  const header = headerTitle();
  expect(header.props.segments.map((s: { key: string }) => s.key)).toEqual([
    "overview",
    "items",
  ]);
  await act(() => header.props.onSelect("items"));
  expect(screen.getByTestId("library-page")).toBeTruthy();
  expect(headerTitle().props.selected).toBe("items");
});

test("opens a movie library on its recommended rows", async () => {
  await renderHome(MOVIES);

  expect(await screen.findByText("open home.recently_added")).toBeTruthy();
  expect(
    screen.getByRole("tab", { name: "library.overview.title" }),
  ).toBeSelected();
  expect(screen.queryByTestId("library-page")).toBeNull();
});

test("Browse shows the library's full list under the switch", async () => {
  await renderHome(MOVIES);

  await fireEvent.press(
    await screen.findByRole("tab", { name: "library.overview.all" }),
  );

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "movies-1" }),
  );
  expect(
    screen.getByRole("tab", { name: "library.overview.all" }),
  ).toBeSelected();
});

test("a row's title opens the full list in that row's order", async () => {
  await renderHome(MOVIES);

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

test("a library without rows is its full list alone, with no switch", async () => {
  await renderHome(COLLECTIONS);

  expect(await screen.findByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "boxsets-1" }),
  );
  expect(
    screen.queryByRole("tab", { name: "library.overview.all" }),
  ).toBeNull();
});

test("a genre opens the full list filtered to it", async () => {
  await renderHome(MOVIES);

  expect(await screen.findByText("library.filters.genres")).toBeTruthy();
  await fireEvent.press(await screen.findByText("Action"));

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "movies-1", genre: "Action" }),
  );
});
