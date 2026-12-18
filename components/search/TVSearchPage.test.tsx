import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { TVPadding } from "@/constants/TVSizes";
import { TVOS_TAB_BAR_TOP_INSET } from "@/constants/Values";
import { UnderNativeTabs } from "@/test-utils/nativeTabs";
import * as scaleSizeModule from "@/utils/scaleSize";
import { TVSearchPage } from "./TVSearchPage";

let mockTopInset = 60;
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({
    top: mockTopInset,
    right: 0,
    bottom: 0,
    left: 0,
  }),
}));
jest.mock("@/providers/JellyfinProvider", () => {
  const { atom } = jest.requireActual("jotai");
  return { apiAtom: atom({ basePath: "http://server" }) };
});
// The real module drags the whole settings UI in; the TV sizes only read this.
// A poster is its name and its two presses here; its artwork, its glass and
// its focus animation need the native side.
jest.mock("@/components/tv/TVPosterCard", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVPosterCard: ({ item, onPress, onLongPress }: any) => (
      <Pressable
        onPress={() => onPress(item)}
        onLongPress={onLongPress && (() => onLongPress(item))}
      >
        <Text>{item.Name}</Text>
      </Pressable>
    ),
  };
});
// The native search field is the text it is asked to show; the Discover rows
// are not what is under test.
let mockFieldRequest: string | undefined;
jest.mock("@/modules/tv-search", () => ({
  ...jest.requireActual("@/modules/tv-search/src/TvSearchView.types"),
  TvSearchView: ({ textRequest }: { textRequest?: string }) => {
    mockFieldRequest = textRequest;
    return null;
  },
}));
let mockSuggestions: BaseItemDto[] = [];
jest.mock("@/hooks/useSearchSuggestions", () => ({
  useSearchSuggestions: () => ({ data: mockSuggestions, isLoading: false }),
}));
let mockGenres: BaseItemDto[] = [];
jest.mock("@/hooks/useSearchShelves", () => ({
  useSearchGenres: () => ({ data: mockGenres }),
  useSearchShelf: (shelf: string) => ({
    data: [{ Id: shelf, Type: "Movie", Name: `a ${shelf} title` }],
  }),
}));
jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock("@/components/seerr/discover/TVDiscover", () => ({
  TVDiscover: () => null,
}));
// Seerr's results are what they were asked for.
jest.mock("./TVSeerrSearchResults", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    TVSeerrSearchResults: ({ searchQuery }: { searchQuery: string }) => (
      <Text>{`seerr results for ${searchQuery}`}</Text>
    ),
  };
});
jest.mock("./TVSearchTabBadges", () => ({ TVSearchTabBadges: () => null }));
// The top hit loads its overview and can start playback.
jest.mock("@/hooks/useItemQuery", () => ({
  useItemQuery: () => ({ data: undefined }),
}));
const mockPlayMedia = jest.fn();
jest.mock("@/hooks/usePlayMedia", () => ({
  usePlayMedia: () => mockPlayMedia,
}));

const studio: BaseItemDto = { Id: "studio-1", Type: "Studio", Name: "Pixar" };
const actor: BaseItemDto = { Id: "person-1", Type: "Person", Name: "Tom" };

const renderPage = async (
  results: { studios?: BaseItemDto[]; actors?: BaseItemDto[] },
  onItemPress = jest.fn(),
  onItemLongPress = jest.fn(),
) => {
  const page = () => (
    <TVSearchPage
      search='pix'
      setSearch={() => {}}
      debouncedSearch='pix'
      {...results}
      loading={false}
      noResults={false}
      onItemPress={onItemPress}
      onItemLongPress={onItemLongPress}
      searchType='Library'
      setSearchType={() => {}}
      showDiscover={false}
    />
  );
  const { rerender } = await render(page(), { wrapper: UnderNativeTabs });
  return { onItemPress, onItemLongPress, rerender: () => rerender(page()) };
};

afterEach(() => {
  mockTopInset = 60;
  mockFieldRequest = undefined;
  mockSuggestions = [];
  jest.restoreAllMocks();
});

test("keeps the Apple TV search field in place as the tab bar settles", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  jest.spyOn(Platform, "isTV", "get").mockReturnValue(true);
  jest.spyOn(scaleSizeModule, "scaleSize").mockImplementation((size) => size);
  const { rerender } = await renderPage({});

  const paddingTop = TVOS_TAB_BAR_TOP_INSET + TVPadding.vertical;
  expect(screen.root?.children[0]).toHaveStyle({ paddingTop });
  mockTopInset = TVOS_TAB_BAR_TOP_INSET;
  await rerender();

  expect(screen.root?.children[0]).toHaveStyle({ paddingTop });
});

describe("TV search studios", () => {
  test("lists the studios in a section of their own and opens one", async () => {
    const { onItemPress } = await renderPage({ studios: [studio] });

    expect(screen.getByText("search.studios")).toBeTruthy();
    await fireEvent.press(screen.getByText("Pixar"));
    expect(onItemPress).toHaveBeenCalledWith(studio);
  });

  test("shows no studios section when the search found none", async () => {
    await renderPage({ studios: [], actors: [actor] });

    expect(screen.queryByText("search.studios")).toBeNull();
    expect(screen.getByText("search.actors")).toBeTruthy();
  });

  // The long press marks an item played, which means nothing for a studio.
  test("offers the long press on a person but not on a studio", async () => {
    const { onItemLongPress } = await renderPage({
      studios: [studio],
      actors: [actor],
    });

    await fireEvent(screen.getByText("Pixar"), "longPress");
    expect(onItemLongPress).not.toHaveBeenCalled();

    await fireEvent(screen.getByText("Tom"), "longPress");
    expect(onItemLongPress).toHaveBeenCalledWith(actor);
  });
});

describe("the empty search", () => {
  const renderEmpty = async (props: {
    recentSearches?: string[];
    setSearch?: (text: string) => void;
    onClearRecentSearches?: () => void;
  }) =>
    render(
      <TVSearchPage
        search=''
        setSearch={props.setSearch ?? (() => {})}
        debouncedSearch=''
        loading={false}
        noResults={false}
        onItemPress={jest.fn()}
        searchType='Library'
        setSearchType={() => {}}
        showDiscover={false}
        recentSearches={props.recentSearches}
        onClearRecentSearches={props.onClearRecentSearches}
      />,
      { wrapper: UnderNativeTabs },
    );

  test("shows the last searches and titles from the library", async () => {
    mockSuggestions = [{ Id: "m1", Type: "Movie", Name: "Arrival" }];
    await renderEmpty({ recentSearches: ["rookie", "ncis"] });

    expect(screen.getByText("rookie")).toBeTruthy();
    expect(screen.getByText("ncis")).toBeTruthy();
    expect(screen.getByText("search.suggestions")).toBeTruthy();
    expect(screen.getByText("Arrival")).toBeTruthy();
  });

  test("offers the genres and the rows the phone has", async () => {
    mockGenres = [{ Id: "g1", Type: "Genre", Name: "Comedy" }];
    await renderEmpty({});

    expect(screen.getByText("Comedy")).toBeTruthy();
    expect(screen.getByText("a unwatched title")).toBeTruthy();
    expect(screen.getByText("a topRated title")).toBeTruthy();
  });

  test("a picked search goes into the field and is searched", async () => {
    const setSearch = jest.fn();
    await renderEmpty({ recentSearches: ["rookie"], setSearch });

    await fireEvent.press(screen.getByText("rookie"));
    expect(setSearch).toHaveBeenCalledWith("rookie");
    expect(JSON.parse(mockFieldRequest!)).toEqual({ id: 1, text: "rookie" });

    // The same search again is a new request, so the field takes it after typing.
    await fireEvent.press(screen.getByText("rookie"));
    expect(JSON.parse(mockFieldRequest!)).toEqual({ id: 2, text: "rookie" });
  });

  test("clear forgets them", async () => {
    const onClearRecentSearches = jest.fn();
    await renderEmpty({ recentSearches: ["rookie"], onClearRecentSearches });

    await fireEvent.press(screen.getByText("search.clear_recent"));
    expect(onClearRecentSearches).toHaveBeenCalled();
  });

  test("shows nothing of it once something is typed", async () => {
    mockSuggestions = [{ Id: "m1", Type: "Movie", Name: "Arrival" }];
    await renderPage({});
    expect(screen.queryByText("search.suggestions")).toBeNull();
  });
});

test("puts the best match above the rows and opens it", async () => {
  const best: BaseItemDto = { Id: "s1", Type: "Series", Name: "The Rookie" };
  const onItemPress = jest.fn();
  await render(
    <TVSearchPage
      search='rookie'
      setSearch={() => {}}
      debouncedSearch='rookie'
      series={[best]}
      topHit={best}
      loading={false}
      noResults={false}
      onItemPress={onItemPress}
      searchType='Library'
      setSearchType={() => {}}
      showDiscover={false}
    />,
    { wrapper: UnderNativeTabs },
  );

  expect(screen.getByTestId("tv-search-top-hit")).toBeTruthy();
  expect(screen.getByText("search.top_hit")).toBeTruthy();
  // A series has no Play of its own there; Details opens it.
  expect(screen.queryByText("common.play")).toBeNull();
  await fireEvent.press(screen.getByText("search.top_hit_details"));
  expect(onItemPress).toHaveBeenCalledWith(best);
});

test("plays a film from the best match where it left off", async () => {
  const best: BaseItemDto = {
    Id: "m1",
    Type: "Movie",
    Name: "Lift",
    UserData: { PlaybackPositionTicks: 1234, Key: "m1" },
  };
  mockPlayMedia.mockClear();
  await render(
    <TVSearchPage
      search='lift'
      setSearch={() => {}}
      debouncedSearch='lift'
      movies={[best]}
      topHit={best}
      loading={false}
      noResults={false}
      onItemPress={() => {}}
      searchType='Library'
      setSearchType={() => {}}
      showDiscover={false}
    />,
    { wrapper: UnderNativeTabs },
  );

  await fireEvent.press(screen.getByText("common.play"));
  expect(mockPlayMedia).toHaveBeenCalledWith(
    { itemId: "m1", offline: false, playbackPositionTicks: 1234 },
    { item: best },
  );
});

describe("a search the library has nothing for", () => {
  const renderEmpty = (props: {
    seerrFallback: boolean;
    seerrNoResults?: boolean;
  }) =>
    render(
      <TVSearchPage
        search='dune'
        setSearch={() => {}}
        debouncedSearch='dune'
        loading={false}
        noResults
        onItemPress={() => {}}
        onItemLongPress={() => {}}
        searchType='Library'
        setSearchType={() => {}}
        showDiscover
        seerrLoading={false}
        {...props}
      />,
      { wrapper: UnderNativeTabs },
    );

  test("shows Seerr's results in its place, to request from", async () => {
    await renderEmpty({ seerrFallback: true });
    expect(screen.getByText("search.not_in_library_seerr")).toBeTruthy();
    expect(screen.getByText("seerr results for dune")).toBeTruthy();
    expect(screen.queryByText("search.no_results_found_for")).toBeNull();
  });

  test("heads nothing when Seerr has nothing either", async () => {
    await renderEmpty({ seerrFallback: true, seerrNoResults: true });
    expect(screen.queryByText("search.not_in_library_seerr")).toBeNull();
    // The results' own empty state says so.
    expect(screen.getByText("seerr results for dune")).toBeTruthy();
  });

  test("says it found nothing without Seerr", async () => {
    await renderEmpty({ seerrFallback: false });
    expect(screen.getByText("search.no_results_found_for")).toBeTruthy();
    expect(screen.queryByText("seerr results for dune")).toBeNull();
  });
});
