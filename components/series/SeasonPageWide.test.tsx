import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { Dimensions } from "react-native";
import { apiAtom } from "@/providers/JellyfinProvider";
import type { makeApi } from "@/test-utils/jellyfinApi";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { appRouter } from "@/test-utils/stubModules";
import { SeasonPageWide } from "./SeasonPageWide";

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
// The long-press sheet reaches the download and playback providers.
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));
jest.mock(
  "@/components/common/ServerImage",
  () => jest.requireActual("@/test-utils/serverImage").serverImageModule,
);

// The row's download and played buttons reach native modules; it has its
// own spec.
jest.mock("./SeasonActionRow", () => ({
  SeasonActionRow: ({ episodes }: { episodes?: unknown[] }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text testID='season-action-row'>{episodes?.length ?? 0}</Text>;
  },
}));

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
} as never;

const episode = (index: number) => ({
  Id: `episode-${index}`,
  Type: "Episode",
  Name: `Folge ${index}`,
  SeriesId: "series-1",
  SeasonId: "season-4",
  ParentIndexNumber: 4,
  IndexNumber: index,
  Overview: `Worum es in Folge ${index} geht.`,
  UserData: { Played: false, PlaybackPositionTicks: 0 },
});

const testWindow = Dimensions.get("window");

const renderAt = async (width: number) => {
  Dimensions.set({ window: { ...testWindow, width, height: 1180 } });
  await render(
    <QueryWrapper>
      <JotaiProvider store={createStore()}>
        <SeasonPageWide season={SEASON} />
      </JotaiProvider>
    </QueryWrapper>,
  );
  await screen.findByText("Folge 1");
};

beforeEach(() => {
  appRouter.push.mockClear();
  api.mock.reset();
  api.mock.onGet(/\/Shows\/series-1\/Episodes/).reply(200, {
    Items: [episode(1), episode(2), episode(3)],
  });
});

afterEach(async () => {
  await act(async () => {
    Dimensions.set({ window: testWindow });
  });
});

describe("SeasonPageWide", () => {
  test("shows the season and each episode with its overview", async () => {
    await renderAt(820);

    expect(screen.getByText("Staffel 4")).toBeTruthy();
    expect(screen.getByText("Nolan beginnt sein drittes Jahr.")).toBeTruthy();
    expect(screen.getByText("Worum es in Folge 2 geht.")).toBeTruthy();
    // The whole season's download, played and request, over its episodes.
    expect(screen.getByTestId("season-action-row")).toHaveTextContent("3");
  });

  test("opens the episode pressed", async () => {
    await renderAt(820);

    fireEvent.press(screen.getByText("Folge 2"));
    expect(appRouter.push).toHaveBeenCalledTimes(1);
  });

  // The phone opens a season's page too now, laid out closer together.
  test("on a phone the season's name is smaller, its episodes all there", async () => {
    await renderAt(390);

    expect(screen.getByTestId("season-page-name")).toHaveStyle({
      fontSize: 24,
    });
    expect(screen.getByText("Worum es in Folge 3 geht.")).toBeTruthy();
  });
});
