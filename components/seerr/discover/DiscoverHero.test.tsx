import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { stubReactNative } from "@/test-utils/reactNative";
import { Permission } from "@/utils/seerr/permissions";
import { DiscoverSliderType, MediaStatus } from "@/utils/seerr/types";
import { DiscoverHero } from "./DiscoverHero";
import { TVDiscover } from "./TVDiscover";

const mockDiscover = jest.fn();
const mockSeerr = {
  seerrApi: {
    discover: mockDiscover,
    imageProxy: (path?: string) => path && `https://seerr.example${path}`,
  },
  seerrUser: { permissions: 0 },
  isSeerrMovieOrTvResult: (item: { mediaType: string }) =>
    item.mediaType !== "person",
  getTitle: (item: { title?: string; name?: string }) =>
    item?.title ?? item?.name,
  getYear: () => 2026,
  getMediaType: (item: { mediaType: string }) => item?.mediaType,
};
jest.mock("@/hooks/useSeerr", () => ({
  ...jest.requireActual("@/hooks/useSeerr"),
  useSeerr: () => mockSeerr,
}));
const mockQuick = { request: jest.fn(), openPage: jest.fn() };
jest.mock("@/hooks/useSeerrQuickRequest", () => ({
  useSeerrQuickRequest: () => mockQuick,
}));
jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: () => null,
}));
// The rows have their own specs; here only who takes the focus matters.
jest.mock("./TVDiscoverSlide", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    TVDiscoverSlide: ({ isFirstSlide }: { isFirstSlide: boolean }) => (
      <Text>{`row first: ${isFirstSlide}`}</Text>
    ),
  };
});

// Their cards pull the whole sign-in provider in.
jest.mock("./TVRecentlyAddedSlide", () => ({
  TVRecentlyAddedSlide: () => null,
}));
jest.mock("./TVRecentRequestsSlide", () => ({
  TVRecentRequestsSlide: () => null,
}));

const film = {
  id: 7,
  mediaType: "movie",
  title: "Dune",
  overview: "Sand",
  backdropPath: "/dune.jpg",
};
// Same TMDB id as the film: the two are told apart by their kind.
const show = {
  id: 7,
  mediaType: "tv",
  name: "Lanterns",
  overview: "Rings",
  backdropPath: "/lanterns.jpg",
  mediaInfo: { status: MediaStatus.PENDING },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSeerr.seerrUser = { permissions: Permission.REQUEST };
  mockDiscover.mockResolvedValue({
    results: [
      { id: 1, mediaType: "person", backdropPath: "/p.jpg" },
      { id: 2, mediaType: "movie", title: "No picture" },
      film,
      show,
    ],
  });
});

describe("DiscoverHero", () => {
  // React reported "<button> cannot contain a nested <button>" in the browser.
  it("on web keeps the request button out of another button", async () => {
    stubReactNative({ OS: "web" });
    await render(<DiscoverHero />, { wrapper: QueryWrapper });
    await screen.findByText("Dune");
    // The title's dot under the slides is the one button left with its name.
    expect(screen.getAllByRole("button", { name: "Dune" })).toHaveLength(1);
    expect(screen.getAllByLabelText("Dune")).toHaveLength(2);
    jest.restoreAllMocks();
  });

  it("shows the trending titles that have a picture, and opens the one pressed", async () => {
    await render(<DiscoverHero />, { wrapper: QueryWrapper });
    expect(await screen.findByText("Dune")).toBeTruthy();
    expect(screen.getByText("Sand")).toBeTruthy();
    expect(screen.queryByText("No picture")).toBeNull();

    await fireEvent.press(screen.getByText("Lanterns"));
    expect(mockQuick.openPage).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Lanterns", mediaType: "tv" }),
    );
  });

  it("requests what can be requested, and says what already is", async () => {
    await render(<DiscoverHero />, { wrapper: QueryWrapper });
    await fireEvent.press(await screen.findByTestId("discover-hero-request"));
    expect(mockQuick.request).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Dune", canRequest: true }),
    );
    expect(mockQuick.openPage).not.toHaveBeenCalled();
    expect(screen.getByText("seerr.request_status.requested")).toBeTruthy();
  });
});

describe("TVDiscover", () => {
  const sliders = [
    {
      id: 4,
      type: DiscoverSliderType.TRENDING,
      order: 1,
      enabled: true,
      isBuiltIn: true,
    },
  ] as never;

  it("leads with the hero, which takes the focus", async () => {
    await render(<TVDiscover sliders={sliders} />, { wrapper: QueryWrapper });
    expect(await screen.findByTestId("tv-discover-hero")).toBeTruthy();
    expect(screen.getByText("row first: false")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Lanterns"));
    expect(mockQuick.openPage).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Lanterns" }),
    );
  });

  // Nothing trending must not leave the remote without a card in focus.
  it("gives the focus to the first row without a hero", async () => {
    mockDiscover.mockResolvedValue({ results: [] });
    await render(<TVDiscover sliders={sliders} />, { wrapper: QueryWrapper });
    await waitFor(() =>
      expect(screen.getByText("row first: true")).toBeTruthy(),
    );
    expect(screen.queryByTestId("tv-discover-hero")).toBeNull();
  });
});
