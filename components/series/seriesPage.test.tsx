// Spec for app/(auth)/(tabs)/(home,libraries,search,more,tv-favorites,tv-watchlists)/series/[id].tsx.
// It lives here rather than next to the page because Expo Router turns every
// file under app/ into a route. Whether the page draws is under test: the
// sections it holds are stubbed, and useSeriesQueries has its own spec.
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { render, screen } from "@testing-library/react-native";
import { JotaiQueryWrapper } from "@/test-utils/queryWrapper";

const mockItem: { current: BaseItemDto | null } = { current: null };

let mockParams: Record<string, string> = { id: "series-1" };
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setOptions: () => {} }),
}));
jest.mock(
  "@/providers/JellyfinProvider",
  () =>
    jest.requireActual("@/test-utils/jellyfinProvider").jellyfinProviderModule,
);
jest.mock("@/components/series/useSeriesQueries", () => ({
  useSeriesQueries: () => ({
    item: mockItem.current,
    allEpisodes: [],
    isLoading: false,
  }),
}));
jest.mock("@/hooks/useLeaveWhenGone", () => ({ useLeaveWhenGone: () => {} }));
jest.mock("@/hooks/useShuffleQueue", () => ({
  playableQueueItems: () => [],
  useShuffleQueue: () => ({ startShuffle: () => {} }),
}));
jest.mock("@/components/ParallaxPage", () => {
  const { View: MockView } = jest.requireActual("react-native");
  return {
    ParallaxScrollView: ({
      headerImage,
      children,
    }: {
      headerImage: React.ReactNode;
      children: React.ReactNode;
    }) => (
      <MockView>
        <MockView testID='header'>{headerImage}</MockView>
        {children}
      </MockView>
    ),
  };
});
jest.mock("@/components/series/SeriesHeader", () => {
  const { Text: MockText } = jest.requireActual("react-native");
  return {
    SeriesHeader: ({ item }: { item: BaseItemDto }) => (
      <MockText>{item.Name}</MockText>
    ),
  };
});
jest.mock("@/components/series/NextUp", () => ({ NextUp: () => null }));
jest.mock("@/components/series/SeasonPicker", () => ({
  SeasonPicker: () => {
    const { Text } = jest.requireActual("react-native");
    return <Text testID='season-picker'>picker</Text>;
  },
  seasonIndexAtom: jest.requireActual("jotai").atom({}),
}));
jest.mock("@/components/SimilarItems", () => ({ SimilarItems: () => null }));
// The large-window parts (the test window counts as large).
jest.mock("@/components/series/SeasonCovers", () => ({
  SeasonCovers: () => {
    const { Text } = jest.requireActual("react-native");
    return <Text testID='season-covers'>covers</Text>;
  },
}));
jest.mock("@/components/item/ItemPeopleSections", () => ({
  ItemPeopleSections: () => null,
}));
jest.mock("@/components/item/ItemFacts", () => ({ ItemFacts: () => null }));
jest.mock("@/components/series/TVSeriesPage", () => ({
  TVSeriesPage: () => null,
}));
// Play and the action row under the title have their own specs.
jest.mock("@/components/item/ItemActionRow", () => ({
  ItemActionRow: () => null,
}));
jest.mock("@/components/series/SeriesPlayButton", () => ({
  SeriesPlayButton: () => null,
}));
jest.mock("@/components/DownloadItem", () => ({ DownloadItems: () => null }));
jest.mock("@/components/syncplay/SyncPlayButton", () => ({
  SyncPlayButton: () => null,
}));
// A header button the page draws, never pressed here: its SyncPlay check loads the native player module.
jest.mock("@/components/cast/OutputButton", () => ({
  OutputButton: () => null,
}));

const renderPage = async (item: BaseItemDto) => {
  mockItem.current = item;
  const Page =
    require("@/app/(auth)/(tabs)/(home,libraries,search,more,tv-favorites,tv-watchlists)/series/[id]").default;
  await render(<Page />, { wrapper: JotaiQueryWrapper });
};

afterEach(() => {
  mockParams = { id: "series-1" };
});

describe("series page", () => {
  // getItemImageUrl answers null for a series without artwork, where the old
  // helper built an untagged URL; the page hid itself, episodes included.
  test("shows a series that has no artwork", async () => {
    await renderPage({ Id: "series-1", Name: "A Show", Type: "Series" });

    // In a large window the name also stands on the poster, where a series
    // without a logo has it.
    expect((await screen.findAllByText("A Show")).length).toBeGreaterThan(0);
    expect(screen.getByTestId("header")).toBeTruthy();
  });

  test("draws a series' backdrop in the header", async () => {
    await renderPage({
      Id: "series-1",
      Name: "A Show",
      Type: "Series",
      BackdropImageTags: ["backdrop"],
    });

    await screen.findAllByText("A Show");
    expect(
      screen.getByTestId(/\/Items\/series-1\/Images\/Backdrop\?.*tag=backdrop/),
    ).toBeTruthy();
  });

  // A phone picked a season from chips and listed its episodes here; it
  // shows the covers as the iPad does, each opening the season's page.
  test.each([
    [390, 844],
    [1180, 820],
  ])("in a %i × %i window the seasons are covers", async (width, height) => {
    const { Dimensions } = jest.requireActual("react-native");
    const testWindow = Dimensions.get("window");
    Dimensions.set({ window: { ...testWindow, width, height } });
    try {
      await renderPage({ Id: "series-1", Name: "A Show", Type: "Series" });
      expect(await screen.findByTestId("season-covers")).toBeTruthy();
      expect(screen.queryByTestId("season-picker")).toBeNull();
    } finally {
      Dimensions.set({ window: testWindow });
    }
  });

  // Offline there is no season page to open: the picker lists what is kept.
  test("offline the episodes are picked by season on the page", async () => {
    mockParams = { id: "series-1", offline: "true" };
    await renderPage({ Id: "series-1", Name: "A Show", Type: "Series" });
    await screen.findAllByText("A Show");
    expect(screen.queryByTestId("season-covers")).toBeNull();
  });
});
