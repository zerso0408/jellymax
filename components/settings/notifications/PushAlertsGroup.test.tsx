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
  newRequestsAvailable: true,
  newRequests: true,
  watchlistAvailable: true,
  watchlist: true,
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
    mockPreferences = {
      ...ALL,
      requestsAvailable: false,
      newRequestsAvailable: false,
    };
    await render(<PushAlertsGroup />);
    expect(screen.getByTestId("push-alerts-episodes")).toBeTruthy();
    expect(screen.getByTestId("push-alerts-watchlist")).toBeTruthy();
    expect(screen.queryByTestId("push-alerts-requests")).toBeNull();
    // Someone else's requests are for administrators: the server offers them no one else.
    expect(screen.queryByTestId("push-alerts-new-requests")).toBeNull();
  });

  test("nothing when the server sends none of them", async () => {
    mockPreferences = {
      ...ALL,
      episodesAvailable: false,
      requestsAvailable: false,
      newRequestsAvailable: false,
      watchlistAvailable: false,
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

  test("the watchlist and new-request switches send their own change", async () => {
    await render(<PushAlertsGroup />);
    await fireEvent(
      screen.getByTestId("push-alerts-watchlist"),
      "valueChange",
      false,
    );
    await fireEvent(
      screen.getByTestId("push-alerts-new-requests"),
      "valueChange",
      false,
    );
    expect(mockUpdate).toHaveBeenNthCalledWith(1, { watchlist: false });
    expect(mockUpdate).toHaveBeenNthCalledWith(2, { newRequests: false });
  });

  test("tells the screen when a switch with a twin is flipped", async () => {
    const onTwinChange = jest.fn();
    await render(<PushAlertsGroup onTwinChange={onTwinChange} />);

    await fireEvent(
      screen.getByTestId("push-alerts-new-requests"),
      "valueChange",
      false,
    );
    expect(mockUpdate).toHaveBeenCalledWith({ newRequests: false });
    expect(onTwinChange).toHaveBeenCalledWith("newRequests", false);
  });
});
