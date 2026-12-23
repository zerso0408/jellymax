import { fireEvent, render, screen } from "@testing-library/react-native";
import type React from "react";
import { Platform } from "react-native";
import { HOME_NOTIFICATIONS_SETTINGS_ROUTE } from "@/constants/Notifications";
import type { PushNotificationEntry } from "@/utils/notificationHistory";
import { NotificationCenter } from "./NotificationCenter";
import { NotificationCenterButton } from "./NotificationCenterButton";
import { NotificationDialog } from "./NotificationDialog";

const mockPush = jest.fn();
const mockMarkSeen = jest.fn();
let mockHistory: {
  entries?: PushNotificationEntry[];
  available: boolean;
  isLoading: boolean;
  unread: number;
  lastSeen?: number;
};

jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: mockPush }),
}));
const mockShowModal = jest.fn();
jest.mock("@/providers/GlobalModalProvider", () => ({
  useGlobalModal: () => ({ showModal: mockShowModal, hideModal: jest.fn() }),
}));
let mockHeaderRight: (() => React.ReactElement) | undefined;
jest.mock("expo-router", () => ({
  useNavigation: () => ({
    setOptions: (options: { headerRight?: () => React.ReactElement }) => {
      mockHeaderRight = options.headerRight;
    },
  }),
}));
jest.mock("@/hooks/useSafeAreaInsets", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/hooks/useNotificationHistory", () => ({
  useNotificationHistory: () => ({
    ...mockHistory,
    isRefetching: false,
    refetch: jest.fn(),
    markSeen: mockMarkSeen,
  }),
}));

const NOW = Date.now();
const entry = (
  key: string,
  time: number,
  data: Record<string, string>,
): PushNotificationEntry => ({
  key,
  time,
  kind: "Watchlist",
  title: `title ${key}`,
  body: `body ${key}`,
  data,
});

beforeEach(() => {
  mockPush.mockReset();
  mockShowModal.mockReset();
  mockMarkSeen.mockReset();
  mockHistory = { entries: [], available: true, isLoading: false, unread: 0 };
});

describe("the notification center", () => {
  test("says what will show up while there is nothing yet", async () => {
    await render(<NotificationCenter />);
    expect(screen.getByTestId("notification-center-empty")).toBeTruthy();
  });

  test("marks what arrived since the last visit, and the list as seen", async () => {
    mockHistory = {
      ...mockHistory,
      lastSeen: NOW - 60_000,
      entries: [
        entry("new", NOW - 1_000, { type: "Movie", id: "m1" }),
        entry("old", NOW - 120_000, { type: "Movie", id: "m2" }),
      ],
    };
    await render(<NotificationCenter />);
    expect(screen.getAllByTestId("notification-unread")).toHaveLength(1);
    expect(mockMarkSeen).toHaveBeenCalled();
  });

  test("a tap opens what the notification would have", async () => {
    mockHistory = {
      ...mockHistory,
      entries: [
        entry("seerr", NOW, {
          type: "Seerr",
          mediaType: "movie",
          tmdbId: "603",
        }),
      ],
    };
    await render(<NotificationCenter />);
    await fireEvent.press(screen.getByTestId("notification-seerr"));
    expect(mockPush).toHaveBeenCalledWith(
      "/(auth)/(tabs)/(home)/seerr/page?id=603&mediaType=movie",
    );
  });
});

describe("the bell on Home", () => {
  test("the gear opens the notification settings without leaving the Home tab", async () => {
    await render(<NotificationCenter />);
    await render(mockHeaderRight!());
    await fireEvent.press(screen.getByTestId("notification-center-settings"));
    expect(mockPush).toHaveBeenCalledWith(HOME_NOTIFICATIONS_SETTINGS_ROUTE);
    expect(HOME_NOTIFICATIONS_SETTINGS_ROUTE).toContain("/(home)/");
  });

  test("is not there on a server without the plugin's list", async () => {
    mockHistory = { ...mockHistory, entries: undefined, available: false };
    await render(<NotificationCenterButton />);
    expect(screen.queryByTestId("notification-center-button")).toBeNull();
  });

  test("names what is new and opens the list", async () => {
    mockHistory = { ...mockHistory, unread: 2 };
    await render(<NotificationCenterButton />);
    const bell = screen.getByTestId("notification-center-button");
    expect(bell.props.accessibilityLabel).toBe("notification_center.unread");
    await fireEvent.press(bell);
    expect(mockPush).toHaveBeenCalledWith(
      "/(auth)/(tabs)/(home)/notifications",
    );
  });
});

describe("in the browser and the desktop app", () => {
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
  });

  // Lit in the accent it looked as it does with nothing new: both are white.
  test.each([
    [2, 1],
    [0, 0],
  ])("with %i unread the bell has %i red dots", async (unread, dots) => {
    Platform.OS = "web";
    mockHistory = { ...mockHistory, unread };
    await render(<NotificationCenterButton />);
    expect(screen.queryAllByTestId("notification-unread-dot")).toHaveLength(
      dots,
    );
  });

  test("the bell opens the list over the page", async () => {
    Platform.OS = "web";
    await render(<NotificationCenterButton />);
    await fireEvent.press(screen.getByTestId("notification-center-button"));
    expect(mockPush).not.toHaveBeenCalled();
    await render(mockShowModal.mock.calls[0][0]);
    expect(screen.getByTestId("notification-dialog")).toBeTruthy();
  });

  test.each([
    ["notification-movie", expect.stringContaining("m1")],
    ["notification-center-settings", HOME_NOTIFICATIONS_SETTINGS_ROUTE],
  ])("the dialog makes way for what %s opens", async (id, route) => {
    mockHistory = {
      ...mockHistory,
      entries: [entry("movie", NOW, { type: "Movie", id: "m1" })],
    };
    const onClose = jest.fn();
    await render(<NotificationDialog onClose={onClose} />);
    await fireEvent.press(screen.getByTestId(id));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(route);
  });
});
