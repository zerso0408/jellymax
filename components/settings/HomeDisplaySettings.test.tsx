import { fireEvent, render, screen } from "@testing-library/react-native";
import { HomeDisplaySettings } from "./HomeDisplaySettings";

const mockUpdateSettings = jest.fn();
let mockCarousel = true;
let mockLocked = false;

jest.mock("@/modules", () => ({
  isHeroCarouselAvailable: () => mockCarousel,
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: {
      showHeroCarousel: true,
      useEpisodeImagesForNextUp: false,
      mergeNextUpAndContinueWatching: false,
      showUpcomingOnHome: false,
    },
    updateSettings: mockUpdateSettings,
    pluginSettings: { showHeroCarousel: { locked: mockLocked } },
  }),
}));

beforeEach(() => {
  mockCarousel = true;
  mockLocked = false;
});

describe("the home screen's display settings", () => {
  test("hold the carousel at the top, and turn it off", async () => {
    await render(<HomeDisplaySettings appRows={false} />);
    await fireEvent(
      screen.getByTestId("home-hero-carousel"),
      "valueChange",
      false,
    );
    expect(mockUpdateSettings).toHaveBeenCalledWith({
      showHeroCarousel: false,
    });
    expect(screen.getByTestId("home-episode-images")).toBeTruthy();
  });

  test("leave out the carousel where it cannot render", async () => {
    mockCarousel = false;
    await render(<HomeDisplaySettings appRows={false} />);
    expect(screen.queryByTestId("home-hero-carousel")).toBeNull();
  });

  test("keep a carousel the admin locked out of reach", async () => {
    mockLocked = true;
    await render(<HomeDisplaySettings appRows={false} />);
    expect(
      screen.getByTestId("home-hero-carousel").props.disabled ??
        screen.getByTestId("home-hero-carousel").props.accessibilityState
          ?.disabled,
    ).toBe(true);
  });

  test("offer the app's own rows only without Home Screen Sections", async () => {
    await render(<HomeDisplaySettings appRows={false} />);
    expect(screen.queryByTestId("home-merge-next-up")).toBeNull();
    expect(screen.queryByTestId("home-upcoming")).toBeNull();

    await render(<HomeDisplaySettings appRows />);
    await fireEvent(screen.getByTestId("home-upcoming"), "valueChange", true);
    expect(mockUpdateSettings).toHaveBeenCalledWith({
      showUpcomingOnHome: true,
    });
    expect(screen.getByTestId("home-merge-next-up")).toBeTruthy();
  });
});
