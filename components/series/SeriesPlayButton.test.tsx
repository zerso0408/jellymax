import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render as rntlRender, screen } from "@testing-library/react-native";
import { episodeCode, SeriesPlayButton } from "./SeriesPlayButton";

// The pill itself has its spec; here only what it is handed.
jest.mock("@/components/PlayButton", () => ({
  PlayButton: ({ title, item }: { title: string; item: BaseItemDto }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text testID={`play-${item.Id}`}>{title}</Text>;
  },
}));
jest.mock("@/hooks/useItemQuery", () => ({
  useItemQuery: () => ({ data: undefined }),
  useItemQueryOptions: () => ({}),
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: null }),
}));
jest.mock("@/hooks/useDefaultPlaySettings", () => () => ({}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options: { episode: string }) =>
      `${key} ${options.episode}`,
  }),
}));

const episode = (
  id: string,
  season: number,
  index: number,
  userData: Partial<NonNullable<BaseItemDto["UserData"]>> = {},
): BaseItemDto => ({
  Id: id,
  Type: "Episode",
  ParentIndexNumber: season,
  IndexNumber: index,
  UserData: userData as BaseItemDto["UserData"],
});

const render = (ui: React.ReactElement) =>
  rntlRender(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>,
  );

describe("SeriesPlayButton", () => {
  test("names an episode as the rows do", () => {
    expect(episodeCode(episode("e", 2, 4))).toBe("S2:E4");
  });

  // The first unwatched episode, by name.
  test("plays the first episode not watched yet", async () => {
    await render(
      <SeriesPlayButton
        episodes={[
          episode("a", 1, 1, { Played: true }),
          episode("b", 1, 2),
          episode("c", 1, 3),
        ]}
        isOffline={false}
      />,
    );
    expect(screen.getByTestId("play-b")).toHaveTextContent(
      "item_card.play_episode S1:E2",
    );
  });

  // A started episode comes first, and the pill says resume.
  test("resumes the episode that was started", async () => {
    await render(
      <SeriesPlayButton
        episodes={[
          episode("a", 1, 1),
          episode("b", 2, 4, { PlaybackPositionTicks: 600_000_000 }),
        ]}
        isOffline={false}
      />,
    );
    expect(screen.getByTestId("play-b")).toHaveTextContent(
      "item_card.resume_episode S2:E4",
    );
  });

  test("draws nothing for a series with no episodes", async () => {
    await render(<SeriesPlayButton episodes={[]} isOffline={false} />);
    expect(screen.toJSON()).toBeNull();
  });
});
