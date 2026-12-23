import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { apiAtom } from "@/providers/JellyfinProvider";
import type { makeApi } from "@/test-utils/jellyfinApi";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { appRouter } from "@/test-utils/stubModules";
import { TVSeasonPage } from "./TVSeasonPage";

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
jest.mock("@/providers/DownloadProvider", () => ({
  useDownload: () => ({ refreshKey: 0, getDownloadedItems: () => [] }),
}));
jest.mock(
  "@/providers/NetworkStatusProvider",
  () => jest.requireActual("@/test-utils/appProviders").networkStatusModule,
);
jest.mock(
  "@/constants/TVTypography",
  () => jest.requireActual("@/test-utils/stubModules").emptyTVTypographyModule,
);
const mockStartShuffle = jest.fn();
jest.mock("@/hooks/useShuffleQueue", () => ({
  useShuffleQueue: () => ({ startShuffle: mockStartShuffle }),
}));
jest.mock("@/hooks/useTVItemActionModal", () => ({
  useTVItemActionModal: () => ({ showItemActions: () => {} }),
}));
jest.mock("@/components/tv/hooks/useTVFocusAnimation", () => ({
  useTVFocusAnimation: () => ({
    focused: false,
    handleFocus: () => {},
    handleBlur: () => {},
    animatedStyle: {},
  }),
}));
jest.mock("@/components/tv/TVFavoriteButton", () => {
  const { Text } = jest.requireActual("react-native");
  return { TVFavoriteButton: () => <Text>favorite-button</Text> };
});
jest.mock("@/components/tv/TVPlayedButton", () => {
  const { Text } = jest.requireActual("react-native");
  return { TVPlayedButton: () => <Text>played-button</Text> };
});
jest.mock("@/components/common/ItemImage", () => ({ ItemImage: () => null }));
jest.mock(
  "@/components/common/ServerImage",
  () => jest.requireActual("@/test-utils/serverImage").serverImageModule,
);

const api = createStore().get(apiAtom) as ReturnType<typeof makeApi>;

const SEASON = {
  Id: "season-4",
  Type: "Season",
  Name: "Staffel 4",
  SeriesId: "series-1",
  SeriesName: "The Rookie",
  IndexNumber: 4,
  ProductionYear: 2021,
  Overview: "Nolan beginnt sein drittes Jahr.",
  CommunityRating: 7.9,
} as never;

const episode = (index: number, played: boolean) => ({
  Id: `episode-${index}`,
  Type: "Episode",
  Name: `Folge ${index}`,
  SeriesId: "series-1",
  SeasonId: "season-4",
  ParentIndexNumber: 4,
  IndexNumber: index,
  RunTimeTicks: 43 * 60 * 10_000_000,
  Overview: `Worum es in Folge ${index} geht.`,
  LocationType: "FileSystem",
  UserData: { Played: played, PlaybackPositionTicks: 0 },
});

const renderPage = (season = SEASON) =>
  render(
    <QueryWrapper>
      <JotaiProvider store={createStore()}>
        <TVSeasonPage season={season} />
      </JotaiProvider>
    </QueryWrapper>,
  );

beforeEach(() => {
  appRouter.push.mockClear();
  api.mock.reset();
  api.mock.onGet(/\/Shows\/series-1\/Episodes/).reply(200, {
    Items: [episode(1, true), episode(2, false), episode(3, false)],
  });
});

describe("TVSeasonPage", () => {
  test("shows the season's name, year, rating and overview", async () => {
    await renderPage();

    expect(screen.getByTestId("tv-season-title")).toHaveTextContent(
      "Staffel 4",
    );
    expect(screen.getByText("2021")).toBeTruthy();
    expect(screen.getByTestId("tv-community-rating")).toBeTruthy();
    expect(screen.getByText("7.9")).toBeTruthy();
    expect(screen.getByTestId("tv-season-overview")).toHaveTextContent(
      "Nolan beginnt sein drittes Jahr.",
    );
  });

  // Many seasons have neither on the server: nothing stands in their place.
  test("leaves out the rating and overview the server has none of", async () => {
    await renderPage({
      ...(SEASON as object),
      Overview: null,
      CommunityRating: null,
    } as never);

    expect(screen.queryByTestId("tv-community-rating")).toBeNull();
    expect(screen.queryByTestId("tv-season-overview")).toBeNull();
  });

  test("lists the episodes, each opening its page", async () => {
    await renderPage();

    expect(await screen.findByText("2. Folge 2")).toBeTruthy();
    expect(screen.getAllByTestId("tv-season-episode-row")).toHaveLength(3);
    expect(screen.getByText("Worum es in Folge 3 geht.")).toBeTruthy();

    await fireEvent.press(screen.getByText("3. Folge 3"));
    expect(appRouter.push).toHaveBeenCalledWith({
      pathname: "/items/page",
      params: { id: "episode-3" },
    });
  });

  test("plays the season's first unwatched episode", async () => {
    await renderPage();

    await fireEvent.press(await screen.findByText("common.play S4:E2"));
    expect(appRouter.push).toHaveBeenCalledWith({
      pathname: "/items/page",
      params: { id: "episode-2" },
    });
  });

  test("offers watched and favorite for the season", async () => {
    await renderPage();

    expect(screen.getByText("played-button")).toBeTruthy();
    expect(screen.getByText("favorite-button")).toBeTruthy();
  });
});
