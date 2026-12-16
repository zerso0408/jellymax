import { fireEvent, render, screen } from "@testing-library/react-native";
import type { PushPreferences } from "@/utils/pushPreferences";
import { PushAlertsGroup } from "./PushAlertsGroup";

const mockUpdate = jest.fn();
let mockPreferences: PushPreferences | undefined;
jest.mock("@/hooks/usePushPreferences", () => ({
  usePushPreferences: () => ({
    preferences: mockPreferences,
    update: mockUpdate,
  }),
}));

const ALL: PushPreferences = {
  episodesAvailable: true,
  requestsAvailable: true,
  episodes: true,
  requests: true,
};

beforeEach(() => {
  mockUpdate.mockReset();
  mockPreferences = ALL;
});

describe("PushAlertsGroup", () => {
  test("nothing on a server without the plugin's route", async () => {
    mockPreferences = undefined;
    await render(<PushAlertsGroup />);
    expect(screen.queryByTestId("push-alerts")).toBeNull();
  });

  test("only what the server sends", async () => {
    mockPreferences = { ...ALL, requestsAvailable: false };
    await render(<PushAlertsGroup />);
    expect(screen.getByTestId("push-alerts-episodes")).toBeTruthy();
    expect(screen.queryByTestId("push-alerts-requests")).toBeNull();
  });

  test("nothing when the server sends neither", async () => {
    mockPreferences = {
      ...ALL,
      episodesAvailable: false,
      requestsAvailable: false,
    };
    await render(<PushAlertsGroup />);
    expect(screen.queryByTestId("push-alerts")).toBeNull();
  });

  test("a switch sends only its own change", async () => {
    await render(<PushAlertsGroup />);
    await fireEvent(
      screen.getByTestId("push-alerts-requests"),
      "valueChange",
      false,
    );
    expect(mockUpdate).toHaveBeenCalledWith({ requests: false });
  });
});
