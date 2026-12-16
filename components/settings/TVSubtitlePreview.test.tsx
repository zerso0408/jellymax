import { render, screen } from "@testing-library/react-native";
import { TVSubtitlePreview } from "./TVSubtitlePreview";

let mockSettings: Record<string, unknown> = {};
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: mockSettings }),
}));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: () => null }));

// The phone's clip played on the Apple TV with no subtitle in it, so the TV
// draws the sample itself, as the settings set it.
describe("TVSubtitlePreview", () => {
  test("draws the sample in the chosen colour on its background", async () => {
    mockSettings = {
      subtitleColor: "#FFFF00",
      subtitleBackground: true,
      subtitleBackgroundOpacity: 50,
      subtitleSize: 1,
    };
    await render(<TVSubtitlePreview width={720} />);

    expect(screen.getByTestId("tv-subtitle-preview-text")).toHaveStyle({
      color: "#FFFF00",
      backgroundColor: "rgba(0,0,0,0.5)",
    });
  });

  test("grows the text with the subtitle size", async () => {
    mockSettings = { subtitleSize: 2 };
    await render(<TVSubtitlePreview width={1280} />);

    // 55 on mpv's 720 line frame, here 720 lines tall, at twice the size.
    const doubled = 55 * 2;
    expect(screen.getByTestId("tv-subtitle-preview-text")).toHaveStyle({
      fontSize: doubled,
    });
  });
});
