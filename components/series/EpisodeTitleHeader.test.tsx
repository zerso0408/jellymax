import { render, screen, userEvent } from "@testing-library/react-native";
import { EpisodeTitleHeader } from "./EpisodeTitleHeader";

const mockPush = jest.fn();
jest.mock("@/hooks/useAppRouter", () => () => ({ push: mockPush }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, options: { episode_number: number }) =>
      `Episode ${options.episode_number}`,
  }),
}));

describe("EpisodeTitleHeader", () => {
  beforeEach(() => mockPush.mockClear());

  // The way back up: the series, its season and the episode in one line that
  // opens the series at this season.
  test("names the series and opens it at the episode's season", async () => {
    await render(
      <EpisodeTitleHeader
        item={{
          Id: "e",
          Type: "Episode",
          Name: "Pilot",
          SeriesId: "series-1",
          SeriesName: "Snowpiercer",
          SeasonName: "Season 2",
          ParentIndexNumber: 2,
          IndexNumber: 4,
        }}
      />,
    );
    expect(screen.getByText(/Snowpiercer/)).toBeTruthy();
    expect(screen.getByText(/Season 2 · Episode 4/)).toBeTruthy();
    await userEvent.press(screen.getByTestId("episode-series-link"));
    expect(mockPush).toHaveBeenCalledWith(
      "/(auth)/series/series-1?seasonIndex=2",
    );
  });
});
