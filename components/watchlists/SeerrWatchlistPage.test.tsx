import { fireEvent, render, screen } from "@testing-library/react-native";
import { SeerrWatchlistPage } from "./SeerrWatchlistPage";

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock("@/hooks/useSeerr", () => ({ useSeerr: () => ({ seerrApi: {} }) }));
jest.mock("@/hooks/useSeerrWatchlistMenu", () => ({
  useSeerrWatchlistMenu: () => jest.fn(),
}));

const title = (tmdbId: number, mediaType: "movie" | "tv", name: string) => ({
  entry: { tmdbId, mediaType, title: name },
});
let mockTitles = [
  title(1, "movie", "Runner"),
  title(2, "tv", "Arcane"),
  title(3, "movie", "Hope"),
];
jest.mock("@/hooks/useSeerrWatchlist", () => ({
  useSeerrWatchlistShelves: () => ({
    shelves: [{ shelf: "available", titles: mockTitles }],
    visibleCount: mockTitles.length,
    data: mockTitles.map((t) => t.entry),
    isLoading: false,
    isFetching: false,
    errorUpdateCount: 0,
    refetch: jest.fn(),
  }),
}));

// The poster as its title, and the sort menu as one button per sort.
jest.mock("@/components/posters/SeerrPoster", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ item }: { item: { title?: string; name?: string } }) => (
      <Text testID='poster'>{item.title ?? item.name}</Text>
    ),
  };
});
jest.mock("@/components/search/SearchSortMenu", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    SearchSortMenu: ({
      sorts,
      onSort,
    }: {
      sorts: { value: string; label: string }[];
      onSort: (value: string) => void;
    }) =>
      sorts.map((s) => (
        <Pressable
          key={s.value}
          testID={`sort-${s.value}`}
          onPress={() => onSort(s.value)}
        >
          <Text>{s.label}</Text>
        </Pressable>
      )),
  };
});

const posters = () =>
  screen.getAllByTestId("poster").map((p) => p.props.children);

beforeEach(() => {
  mockTitles = [
    title(1, "movie", "Runner"),
    title(2, "tv", "Arcane"),
    title(3, "movie", "Hope"),
  ];
});

describe("SeerrWatchlistPage", () => {
  it("shows movies or series only", async () => {
    await render(<SeerrWatchlistPage />);
    expect(posters()).toEqual(["Runner", "Arcane", "Hope"]);

    await fireEvent.press(screen.getByTestId("watchlist-kind-movie"));
    expect(posters()).toEqual(["Runner", "Hope"]);

    await fireEvent.press(screen.getByTestId("watchlist-kind-tv"));
    expect(posters()).toEqual(["Arcane"]);
  });

  it("sorts the shelf by the sort picked", async () => {
    await render(<SeerrWatchlistPage />);
    await fireEvent.press(screen.getByTestId("sort-name"));
    expect(posters()).toEqual(["Arcane", "Hope", "Runner"]);
  });

  it("offers no kinds for a list of one kind", async () => {
    mockTitles = [title(1, "movie", "Runner"), title(3, "movie", "Hope")];
    await render(<SeerrWatchlistPage />);
    expect(screen.queryByTestId("watchlist-kind-movie")).toBeNull();
    expect(posters()).toEqual(["Runner", "Hope"]);
  });
});
