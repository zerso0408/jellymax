import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { apiAtom } from "@/providers/JellyfinProvider";
import type { makeApi } from "@/test-utils/jellyfinApi";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { appRouter } from "@/test-utils/stubModules";
import { TVSeriesPage } from "./TVSeriesPage";

let mockRequestMore: (() => void) | undefined;
jest.mock("@/hooks/useSeerrSeriesRequest", () => ({
  useSeerrSeriesRequest: () => mockRequestMore,
}));

jest.mock("expo-router", () => ({
  useSegments: () => ["(auth)", "(tabs)", "(home)"],
}));
jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock(
  "@/providers/JellyfinProvider",
  () =>
    jest.requireActual("@/test-utils/jellyfinProvider").jellyfinProviderModule,
);
jest.mock("@/providers/OfflineModeProvider", () => ({
  useOfflineMode: () => false,
}));
jest.mock(
  "@/providers/NetworkStatusProvider",
  () => jest.requireActual("@/test-utils/appProviders").networkStatusModule,
);
jest.mock("@/providers/DownloadProvider", () => ({
  useDownload: () => ({
    refreshKey: 0,
    getDownloadedItems: () => [],
  }),
}));
jest.mock(
  "@/constants/TVTypography",
  () => jest.requireActual("@/test-utils/stubModules").emptyTVTypographyModule,
);
jest.mock("@/hooks/useTVThemeMusic", () => ({ useTVThemeMusic: () => {} }));
jest.mock("@/hooks/useShuffleQueue", () => ({
  useShuffleQueue: () => ({ startShuffle: jest.fn() }),
}));

// The TV button's focus animation reaches the inactivity chain; the press
// and the disabled prop are what is under test.
jest.mock("@/components/tv/hooks/useTVFocusAnimation", () => ({
  useTVFocusAnimation: () => ({
    focused: false,
    handleFocus: () => {},
    handleBlur: () => {},
    animatedStyle: {},
  }),
}));
jest.mock("@/components/series/TVSeriesHeader", () => ({
  TVSeriesHeader: () => null,
}));
jest.mock("@/components/series/TVEpisodeList", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    TVEpisodeList: () => <Text>episode-row</Text>,
  };
});
// A season cover is a poster card: its name, pressed with its season.
jest.mock("@/components/tv/TVPosterCard", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVPosterCard: ({
      item,
      onPress,
    }: {
      item: { Name: string };
      onPress: () => void;
    }) => (
      <Pressable onPress={onPress}>
        <Text>{item.Name}</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/components/tv/TVPlayedButton", () => {
  const { Text } = jest.requireActual("react-native");
  return { TVPlayedButton: () => <Text>played-button</Text> };
});
jest.mock("@/components/TVSimilarItems", () => ({
  TVSimilarItems: () => null,
}));
jest.mock("@/components/tv/TVCastCrewText", () => ({
  TVCastCrewText: () => null,
}));
jest.mock("@/components/tv/TVFavoriteButton", () => ({
  TVFavoriteButton: () => null,
}));
jest.mock("@/components/common/ItemImage", () => ({ ItemImage: () => null }));
// SeasonPicker is imported for its seasonIndexAtom only; its syncplay button
// reaches the native player module.
jest.mock("@/components/syncplay/SyncPlayQueueButton", () => ({
  SyncPlayQueueButton: () => null,
}));
jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);

// react-test-renderer has no native view behind TVFocusGuideView.
const RN = jest.requireActual("react-native");
Object.defineProperty(RN, "TVFocusGuideView", {
  value: RN.View,
  configurable: true,
});
// A season opens its own page on TV only.
Object.defineProperty(RN.Platform, "isTV", { value: true, configurable: true });

const api = createStore().get(apiAtom) as ReturnType<typeof makeApi>;
const season = (index: number) => ({
  Id: `season-${index}`,
  Name: `Season ${index}`,
  Type: "Season",
  SeriesId: "series-1",
  IndexNumber: index,
});
const serveSeasons = (count: number) =>
  api.mock.onGet(/\/Shows\/series-1\/Seasons/).reply(200, {
    Items: Array.from({ length: count }, (_, i) => season(i + 1)),
  });

const SERIES = {
  Id: "series-1",
  Type: "Series",
  Name: "Show",
} as never;

const renderPage = async (store: ReturnType<typeof createStore>) =>
  render(
    <QueryWrapper>
      <JotaiProvider store={store}>
        <TVSeriesPage item={SERIES} allEpisodes={[]} />
      </JotaiProvider>
    </QueryWrapper>,
  );

beforeEach(() => {
  mockRequestMore = undefined;
  api.mock.reset();
  api.mock.onGet(/\/Shows\/series-1\/Episodes/).reply(200, { Items: [] });
  serveSeasons(1);
});

describe("TVSeriesPage Request more", () => {
  test("renders the action and forwards its press", async () => {
    mockRequestMore = jest.fn();
    const store = createStore();

    await renderPage(store);
    await fireEvent.press(await screen.findByText("seerr.request_more"));

    expect(mockRequestMore).toHaveBeenCalledTimes(1);
  });

  test("renders no action while the hook offers none", async () => {
    const store = createStore();

    await renderPage(store);

    expect(screen.queryByText("seerr.request_more")).toBeNull();
  });
});

describe("TVSeriesPage seasons", () => {
  test("shows a cover per season, each opening the season's own page", async () => {
    serveSeasons(3);

    await renderPage(createStore());
    await fireEvent.press(await screen.findByText("Season 2"));

    expect(screen.getByText("Season 1")).toBeTruthy();
    expect(screen.getByText("Season 3")).toBeTruthy();
    expect(screen.getByText("item_card.seasons")).toBeTruthy();
    expect(screen.queryByText("episode-row")).toBeNull();
    expect(appRouter.push).toHaveBeenCalledWith({
      pathname: "/seasons/[seasonId]",
      params: { seasonId: "season-2" },
    });
  });

  test("shows the episodes of a series with one season on its page", async () => {
    await renderPage(createStore());

    expect(await screen.findByText("Season 1")).toBeTruthy();
    expect(screen.getByText("episode-row")).toBeTruthy();
  });

  test("offers the watched toggle for the whole series", async () => {
    await renderPage(createStore());

    expect(await screen.findByText("played-button")).toBeTruthy();
  });
});
