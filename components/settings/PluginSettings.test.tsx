import { render, screen } from "@testing-library/react-native";
import { PluginSettings } from "./PluginSettings";

let mockOffered = true;
jest.mock("@/utils/sentry", () => ({
  crashReportsOffered: () => mockOffered,
  sentryDebugInDev: false,
}));
jest.mock("@sentry/react-native", () => ({}));
jest.mock("sonner-native", () => ({ toast: {} }));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: jest.fn() }),
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { sentryEnabled: true, openSubtitlesEnabled: false },
    updateSettings: jest.fn(),
    pluginSettings: {},
  }),
}));

describe("PluginSettings", () => {
  test("offers crash reports where they reach someone", async () => {
    mockOffered = true;
    await render(<PluginSettings />);
    expect(
      screen.getByText("home.settings.plugins.crash_reports"),
    ).toBeTruthy();
  });

  // A fork on the project's DSN sends nothing: the switch would promise what never happens.
  test("asks nothing where they would reach no one", async () => {
    mockOffered = false;
    await render(<PluginSettings />);
    expect(
      screen.queryByText("home.settings.plugins.crash_reports"),
    ).toBeNull();
  });
});
