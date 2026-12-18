import { act, renderHook } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { createStore, Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { AppState } from "react-native";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useAppBadge } from "./useAppBadge";

const mockRefetch = jest.fn();
let mockHistory: {
  available: boolean;
  unread: number;
  isLoading: boolean;
  error: unknown;
};

jest.mock("@/hooks/useNotificationHistory", () => ({
  useNotificationHistory: () => ({ ...mockHistory, refetch: mockRefetch }),
}));

const setBadge = Notifications.setBadgeCountAsync as jest.Mock;
const onReceived = Notifications.addNotificationReceivedListener as jest.Mock;

let store: ReturnType<typeof createStore>;
const wrapper = ({ children }: { children: ReactNode }) => (
  <JotaiProvider store={store}>{children}</JotaiProvider>
);

const signIn = () => {
  store.set(apiAtom, { basePath: "http://server" } as never);
  store.set(userAtom, { Id: "u1" } as never);
};

beforeEach(() => {
  store = createStore();
  mockHistory = { available: true, unread: 0, isLoading: false, error: null };
});

// The icon showed the number of sessions playing on the server, which an
// admin's background task wrote and nothing ever cleared: a 2 for two read
// notifications.
test("shows the notification center's unread count", async () => {
  signIn();
  mockHistory.unread = 3;

  await renderHook(() => useAppBadge(), { wrapper });

  expect(setBadge).toHaveBeenLastCalledWith(3);
});

test("goes to 0 once the list was opened", async () => {
  signIn();
  mockHistory.unread = 2;
  const { rerender } = await renderHook(() => useAppBadge(), { wrapper });

  mockHistory.unread = 0;
  await rerender({});

  expect(setBadge).toHaveBeenLastCalledWith(0);
});

test("clears a number left behind on a server without the plugin's list", async () => {
  signIn();
  mockHistory = {
    available: false,
    unread: 0,
    isLoading: false,
    error: { response: { status: 404 } },
  };

  await renderHook(() => useAppBadge(), { wrapper });

  expect(setBadge).toHaveBeenLastCalledWith(0);
});

test("clears the number when signed out", async () => {
  mockHistory = { available: false, unread: 0, isLoading: false, error: null };

  await renderHook(() => useAppBadge(), { wrapper });

  expect(setBadge).toHaveBeenLastCalledWith(0);
});

test("leaves the number while the list loads or cannot be read", async () => {
  signIn();
  mockHistory = { available: false, unread: 0, isLoading: true, error: null };
  const { rerender } = await renderHook(() => useAppBadge(), { wrapper });

  mockHistory = {
    available: false,
    unread: 0,
    isLoading: false,
    error: new Error("offline"),
  };
  await rerender({});

  expect(setBadge).not.toHaveBeenCalled();
});

test("reads the list again when a push arrives or the app comes to the front", async () => {
  const listeners: ((state: string) => void)[] = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation(((
    _: string,
    listener: (state: string) => void,
  ) => {
    listeners.push(listener);
    return { remove: jest.fn() };
  }) as never);
  signIn();
  await renderHook(() => useAppBadge(), { wrapper });

  await act(async () => onReceived.mock.calls[0][0]({}));
  await act(async () => {
    for (const listener of listeners) listener("active");
  });
  await act(async () => {
    for (const listener of listeners) listener("background");
  });

  expect(mockRefetch).toHaveBeenCalledTimes(2);
});

test("does not read the list when signed out", async () => {
  await renderHook(() => useAppBadge(), { wrapper });

  await act(async () => onReceived.mock.calls[0][0]({}));

  expect(mockRefetch).not.toHaveBeenCalled();
});
