import { fireEvent, render, screen } from "@testing-library/react-native";
import { HomeHeaderLeft } from "./HomeHeaderButtons";
import { HomeHeaderRight } from "./HomeHeaderRight";

const mockNavigate = jest.fn();
const mockPush = jest.fn();
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ navigate: mockNavigate, push: mockPush }),
}));
jest.mock("@/components/cast/OutputButton", () => ({
  OutputButton: () => {
    const { Text } = require("react-native");
    return <Text testID='header-output'>output</Text>;
  },
}));
jest.mock("@/components/syncplay/SyncPlayButton", () => ({
  SyncPlayButton: () => {
    const { Text } = require("react-native");
    return <Text testID='header-syncplay'>syncplay</Text>;
  },
}));
jest.mock("@/components/notifications/NotificationCenterButton", () => ({
  NotificationCenterButton: () => {
    const { Text } = require("react-native");
    return <Text testID='header-notifications'>notifications</Text>;
  },
}));
jest.mock("@/components/profiles/ProfileHeaderButton", () => ({
  ProfileHeaderButton: () => {
    const { Text } = require("react-native");
    return <Text testID='header-profile'>profile</Text>;
  },
}));
jest.mock("@/components/navigation/SidebarToggle", () => ({
  SidebarShowHeaderButton: () => {
    const { Text } = require("react-native");
    return <Text testID='header-sidebar'>sidebar</Text>;
  },
}));

afterEach(() => jest.clearAllMocks());

test("the search stands before the downloads and opens the search tab", async () => {
  await render(<HomeHeaderLeft hasDownloads={false} sidebarHidden={false} />);
  const search = screen.getByTestId("home-search-button");
  const downloads = screen.getByTestId("home-downloads-button");
  const order = screen
    .getAllByTestId(/^home-/)
    .map((node) => node.props.testID);
  expect(order).toEqual(["home-search-button", "home-downloads-button"]);

  await fireEvent.press(search);
  expect(mockNavigate).toHaveBeenCalledWith("/(auth)/(tabs)/(search)");
  await fireEvent.press(downloads);
  expect(mockPush).toHaveBeenCalledWith("/(auth)/downloads");
});

test("the sidebar's ☰ leads, where the sidebar is put away", async () => {
  await render(<HomeHeaderLeft hasDownloads sidebarHidden />);
  expect(screen.getByText("sidebar")).toBeTruthy();
});

test("the bell stands between SyncPlay and the profile", async () => {
  await render(<HomeHeaderRight />);
  const order = screen
    .getAllByTestId(/^header-/)
    .map((node) => node.props.testID);
  expect(order).toEqual([
    "header-output",
    "header-syncplay",
    "header-notifications",
    "header-profile",
  ]);
});
