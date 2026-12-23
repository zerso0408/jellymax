import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SeasonActionRow } from "./SeasonActionRow";

const mockRequestMore = jest.fn();
let mockOffersRequest = true;
const mockItemQuery = jest.fn();
jest.mock("@/hooks/useItemQuery", () => ({
  useItemQuery: (...args: unknown[]) => mockItemQuery(...args),
}));
jest.mock("@/hooks/useSeerrSeriesRequest", () => ({
  useSeerrSeriesRequest: () =>
    mockOffersRequest ? mockRequestMore : undefined,
}));
jest.mock("@/components/DownloadItem", () => ({
  DownloadItems: ({ items }: { items: unknown[] }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text testID='season-download'>{items.length}</Text>;
  },
}));
jest.mock("@/components/PlayedStatus", () => ({
  PlayedStatus: ({ items }: { items: unknown[] }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text testID='season-played'>{items.length}</Text>;
  },
}));
jest.mock("@/utils/downloadsSupported", () => ({ downloadsSupported: true }));

const SEASON = {
  Id: "season-2",
  Type: "Season",
  SeriesId: "series-1",
} as BaseItemDto;
const EPISODES = [{ Id: "episode-1" }, { Id: "episode-2" }];

beforeEach(() => {
  mockOffersRequest = true;
  mockRequestMore.mockClear();
  mockItemQuery.mockReturnValue({ data: { Id: "series-1", Type: "Series" } });
});

// The series page listed a season's episodes under these three; the phone
// opens the season's own page now, and they came along.
test("downloads, marks and requests the whole season", async () => {
  await render(<SeasonActionRow season={SEASON} episodes={EPISODES} />);

  expect(screen.getByTestId("season-download")).toHaveTextContent("2");
  expect(screen.getByTestId("season-played")).toHaveTextContent("2");
  await fireEvent.press(screen.getByLabelText("seerr.request_more"));
  expect(mockRequestMore).toHaveBeenCalledTimes(1);
});

// GET /Items leaves the TMDB id out unless asked, and Seerr knew no series.
test("asks for the series' provider ids, which the request needs", async () => {
  await render(<SeasonActionRow season={SEASON} episodes={EPISODES} />);
  expect(mockItemQuery).toHaveBeenCalledWith("series-1", false, [
    "ProviderIds",
  ]);
});

test("leaves the request out where Seerr offers none, and itself with nothing", async () => {
  mockOffersRequest = false;
  await render(<SeasonActionRow season={SEASON} episodes={EPISODES} />);
  expect(screen.queryByLabelText("seerr.request_more")).toBeNull();
  await screen.unmount();

  await render(<SeasonActionRow season={SEASON} episodes={[]} />);
  expect(screen.queryByTestId("season-action-row")).toBeNull();
});
