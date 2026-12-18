import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { Platform } from "react-native";
import {
  TV_LIBRARY_PREVIEW_DELAY_MS,
  TV_LIBRARY_SEGMENT_FOCUS_DELAY_MS,
} from "@/constants/LibraryOverview";
import { makeApi } from "@/test-utils/jellyfinApi";
import { UnderNativeTabs } from "@/test-utils/nativeTabs";
import { pressTVBack } from "@/test-utils/tvBackPress";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { requestTVFocus } from "@/utils/requestTVFocus";
import { TVLibraryBrowser } from "./TVLibraryBrowser";

// No native view behind TVFocusGuideView in the test renderer.
const RN = jest.requireActual("react-native");
Object.defineProperty(RN, "TVFocusGuideView", {
  value: RN.View,
  configurable: true,
});

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/utils/atoms/settings", () =>
  jest
    .requireActual("@/test-utils/settings")
    .makeSettingsModule({ hiddenLibraries: ["hidden-1"] }),
);
// Moves the native focus engine, which Jest has none of: the spec asserts
// where the focus was sent.
jest.mock("@/utils/requestTVFocus", () => ({ requestTVFocus: jest.fn() }));
const mockShuffle = jest.fn();
// The full grid is the route's page, with its own spec: here it shows what it
// was handed.
jest.mock("@/app/(auth)/(tabs)/(libraries)/[libraryId]", () => ({
  LibraryPage: ({
    params,
    embedded,
  }: {
    params: object;
    embedded?: { setHeaderActions: (actions: object[]) => void };
  }) => {
    const { useEffect } = require("react");
    const { Text } = require("react-native");
    const setHeaderActions = embedded?.setHeaderActions;
    useEffect(() => {
      setHeaderActions?.([
        {
          key: "shuffle",
          icon: "shuffle",
          label: "Shuffle",
          onPress: mockShuffle,
        },
      ]);
      return () => setHeaderActions?.([]);
    }, [setHeaderActions]);
    return <Text testID='library-page'>{JSON.stringify(params)}</Text>;
  },
}));
// A row is Home's, with its own spec: here it shows its title and See all.
jest.mock("@/components/home/InfiniteScrollingCollectionList.tv", () => ({
  InfiniteScrollingCollectionList: ({
    title,
    onPressSeeAll,
  }: {
    title: string;
    onPressSeeAll?: () => void;
  }) => {
    const { Text, TouchableOpacity, View } = require("react-native");
    return (
      <View>
        <Text>{title}</Text>
        {onPressSeeAll && (
          <TouchableOpacity onPress={onPressSeeAll}>
            <Text>{`see all ${title}`}</Text>
          </TouchableOpacity>
        )}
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
const SHOWS = {
  Id: "shows-1",
  Name: "Shows",
  Type: "CollectionFolder",
  CollectionType: "tvshows",
};
const MUSIC = {
  Id: "music-1",
  Name: "Music",
  Type: "CollectionFolder",
  CollectionType: "music",
};
const BOOKS = {
  Id: "books-1",
  Name: "Books",
  Type: "CollectionFolder",
  CollectionType: "books",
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
  api.mock.onGet(/\/Items/).reply(200, { Items: [], TotalRecordCount: 7 });
  api.mock.onGet(/\/Movies\/Recommendations/).reply(200, []);
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, { Id: "user-1" });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <TVLibraryBrowser />
      </JotaiProvider>
    </QueryClientProvider>,
    { wrapper: UnderNativeTabs },
  );
};

const sidebarItem = (name: string) => screen.getByRole("button", { name });
/** The label of the view the focus was last sent to. */
const focusedLabel = () =>
  (
    jest.mocked(requestTVFocus).mock.calls.at(-1)?.[0] as
      | { props?: { accessibilityLabel?: string } }
      | undefined
  )?.props?.accessibilityLabel;
/** "All" draws its grid once the pane knows its width and its header's height. */
const layOutAll = async () => {
  await fireEvent(screen.getByTestId("tv-library-header"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 1500, height: 120 } },
  });
  await fireEvent(screen.getByTestId("tv-library-all"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 1500, height: 780 } },
  });
};
const segment = (name: string) => screen.getByLabelText(name);

beforeEach(() => {
  jest.spyOn(Platform, "isTV", "get").mockReturnValue(true);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("lists every library TV can open, the first one shown", async () => {
  await renderBrowser([MOVIES, MUSIC, SHOWS, BOOKS, HIDDEN]);

  expect(await screen.findByRole("button", { name: "Movies" })).toBeSelected();
  expect(sidebarItem("Shows")).not.toBeSelected();
  // TV plays neither music nor books, and the hidden one stays hidden.
  expect(screen.queryByRole("button", { name: "Music" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Books" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Hidden" })).toBeNull();
  expect(await screen.findByText("home.recently_added")).toBeTruthy();
  expect(segment("library.overview.title")).toBeSelected();
});

test("the preview follows the focus once it rests on a library", async () => {
  await renderBrowser([MOVIES, SHOWS]);
  await screen.findByRole("button", { name: "Movies" });
  jest.useFakeTimers();

  await fireEvent(sidebarItem("Shows"), "focus");
  expect(sidebarItem("Movies")).toBeSelected();

  await act(() => jest.advanceTimersByTime(TV_LIBRARY_PREVIEW_DELAY_MS));
  expect(sidebarItem("Shows")).toBeSelected();
});

test("select on a library moves the focus onto its segments", async () => {
  await renderBrowser([MOVIES, SHOWS]);

  await fireEvent.press(await screen.findByRole("button", { name: "Shows" }));

  expect(sidebarItem("Shows")).toBeSelected();
  expect(focusedLabel()).toBe("library.overview.title");
});

test("All shows the library's grid in the pane, the sidebar beside it", async () => {
  await renderBrowser([MOVIES]);

  await fireEvent.press(await screen.findByLabelText("library.overview.all"));
  await layOutAll();

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({ libraryId: "movies-1" }),
  );
  expect(sidebarItem("Movies")).toBeTruthy();
  expect(segment("library.overview.all")).toBeSelected();
});

test("the grid's buttons stand in the pane's header, and leave with it", async () => {
  await renderBrowser([MOVIES]);
  expect(await screen.findByLabelText("library.overview.all")).toBeTruthy();
  expect(screen.queryByText("Shuffle")).toBeNull();

  await fireEvent.press(segment("library.overview.all"));
  await layOutAll();
  const header = within(screen.getByTestId("tv-library-header"));
  await fireEvent.press(header.getByText("Shuffle"));
  expect(mockShuffle).toHaveBeenCalledTimes(1);

  await fireEvent.press(segment("library.overview.title"));
  expect(screen.queryByText("Shuffle")).toBeNull();
});

test("a row's See all opens the grid in that row's order", async () => {
  await renderBrowser([MOVIES]);

  await fireEvent.press(await screen.findByText("see all home.recently_added"));
  await layOutAll();

  expect(screen.getByTestId("library-page")).toHaveTextContent(
    JSON.stringify({
      libraryId: "movies-1",
      sortBy: "DateCreated",
      sortOrder: "Descending",
    }),
  );
});

describe("back", () => {
  test("from the grid returns to the rows, the focus on the segments", async () => {
    await renderBrowser([MOVIES]);
    await fireEvent(
      await screen.findByLabelText("library.overview.title"),
      "focus",
    );
    await fireEvent.press(segment("library.overview.all"));
    await layOutAll();
    expect(screen.getByTestId("library-page")).toBeTruthy();
    jest.mocked(requestTVFocus).mockClear();

    let handled: boolean | null | undefined;
    await act(() => {
      handled = pressTVBack();
    });

    expect(handled).toBe(true);
    expect(screen.queryByTestId("library-page")).toBeNull();
    expect(segment("library.overview.title")).toBeSelected();
    await act(
      () =>
        new Promise((resolve) =>
          setTimeout(resolve, TV_LIBRARY_SEGMENT_FOCUS_DELAY_MS + 50),
        ),
    );
    expect(focusedLabel()).toBe("library.overview.title");
  });

  test("from the rows returns to the library in the sidebar", async () => {
    await renderBrowser([MOVIES, SHOWS]);
    await fireEvent(
      await screen.findByLabelText("library.overview.title"),
      "focus",
    );

    let handled: boolean | null | undefined;
    await act(() => {
      handled = pressTVBack();
    });

    expect(handled).toBe(true);
    expect(focusedLabel()).toBe("Movies");
  });

  // The sidebar is the tab's top: back there is the tab's own, to Home or
  // out of the app, and must not be swallowed.
  test("in the sidebar is left to the tab", async () => {
    await renderBrowser([MOVIES, SHOWS]);
    await fireEvent(
      await screen.findByLabelText("library.overview.title"),
      "focus",
    );
    await fireEvent(sidebarItem("Shows"), "focus");

    expect(pressTVBack()).toBe(false);
  });

  test("is left to the tab before the focus ever entered the pane", async () => {
    await renderBrowser([MOVIES]);
    await screen.findByRole("button", { name: "Movies" });

    expect(pressTVBack()).toBe(false);
  });
});
