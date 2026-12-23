import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { TabBarSettings } from "./TabBarSettings";

const mockUpdateSettings = jest.fn();
let mockSettings: Record<string, unknown> = {};
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: mockSettings,
    updateSettings: mockUpdateSettings,
  }),
}));

const SEERR = { seerrServerUrl: "https://seerr.example" };

beforeEach(() => {
  mockUpdateSettings.mockReset();
  mockSettings = { ...SEERR, phoneTabs: [] };
});

describe("TabBarSettings", () => {
  it("puts the chosen section in the bar, alone", async () => {
    mockSettings = { ...SEERR, phoneTabs: ["favorites"] };
    await render(<TabBarSettings />);
    await fireEvent.press(screen.getByTestId("tab-bar-watchlists"));
    expect(mockUpdateSettings).toHaveBeenCalledWith({
      phoneTabs: ["watchlists"],
    });
  });

  it("takes the extra tab out with None", async () => {
    mockSettings = { ...SEERR, phoneTabs: ["favorites"] };
    await render(<TabBarSettings />);
    await fireEvent.press(screen.getByTestId("tab-bar-none"));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ phoneTabs: [] });
  });

  it("offers no watchlist tab without a Seerr server", async () => {
    mockSettings = { phoneTabs: [] };
    await render(<TabBarSettings />);
    expect(
      screen.getByText("home.settings.tab_bar.watchlists_need_seerr"),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId("tab-bar-watchlists"));
    expect(mockUpdateSettings).not.toHaveBeenCalled();
  });

  describe("in the web header", () => {
    const os = Platform.OS;
    beforeEach(() => {
      Platform.OS = "web";
      mockSettings = { ...SEERR, phoneTabs: ["favorites"] };
    });
    afterEach(() => {
      Platform.OS = os;
    });

    it.each([
      [
        "adds a section beside the other",
        "watchlists",
        ["favorites", "watchlists"],
      ],
      ["takes out one that is there", "favorites", []],
    ])("%s", async (_name, id, phoneTabs) => {
      await render(<TabBarSettings />);
      await fireEvent.press(screen.getByTestId(`tab-bar-${id}`));
      expect(mockUpdateSettings).toHaveBeenCalledWith({ phoneTabs });
    });
  });
});
