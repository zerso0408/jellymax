import { act, renderHook } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { stubReactNative } from "@/test-utils/reactNative";
import { useWebSocketContext, WebSocketProvider } from "./WebSocketProvider";

let mockApi: { basePath: string; accessToken: string } | null;
let mockNetwork: { isConnected: boolean; serverConnected: boolean };
const mockCapabilities = jest.fn().mockResolvedValue(undefined);
const mockRetryExhaustion = jest.fn();
let mockHeaders: Record<string, string> = {};
const mockQueryClient = { invalidateQueries: jest.fn() };

jest.mock("jotai", () => ({ useAtomValue: () => mockApi }));
jest.mock("@/providers/JellyfinProvider", () => ({ apiAtom: {} }));
jest.mock("@/providers/NetworkStatusProvider", () => ({
  useNetworkStatus: () => mockNetwork,
}));
jest.mock("@/hooks/useNetworkAwareQueryClient", () => ({
  useNetworkAwareQueryClient: () => mockQueryClient,
}));
jest.mock("@jellyfin/sdk/lib/utils/api", () => ({
  getSessionApi: () => ({ postFullCapabilities: mockCapabilities }),
}));
jest.mock("@/utils/customHeaders", () => ({
  getJellyfinHeaders: () => mockHeaders,
  hasHeaders: (headers: object) => Object.keys(headers).length > 0,
}));
jest.mock("@/utils/errors", () => ({ describeHttpResponse: () => undefined }));
jest.mock("@/utils/jellyfin/socketFailure", () => ({
  ...jest.requireActual("@/utils/jellyfin/socketFailure"),
  reportSocketFastRetriesExhausted: (...args: unknown[]) =>
    mockRetryExhaustion(...args),
}));

class TestSocket {
  static instances: TestSocket[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  onclose: ((event: { code: number; reason?: string }) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  send = jest.fn();
  close = jest.fn(() => {
    this.readyState = 3;
    this.onclose?.({ code: 1000 });
  });

  /** What the constructor was given, the headers among it. */
  readonly args: unknown[];

  constructor(
    readonly url: string,
    ...rest: unknown[]
  ) {
    this.args = [url, ...rest];
    TestSocket.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  fail() {
    this.readyState = 3;
    // Native platforms commonly emit both for one failed connection.
    this.onerror?.({ message: "connection refused" });
    this.onclose?.({ code: 1006 });
  }
}

const originalWebSocket = globalThis.WebSocket;
const originalAppState = Object.getOwnPropertyDescriptor(
  AppState,
  "currentState",
);
const appStateListeners = new Set<(state: AppStateStatus) => void>();
const latestSocket = () =>
  TestSocket.instances[TestSocket.instances.length - 1];
const wrapper = ({ children }: PropsWithChildren) => (
  <WebSocketProvider>{children}</WebSocketProvider>
);
const advance = (milliseconds: number) =>
  act(async () => {
    jest.advanceTimersByTime(milliseconds);
  });
const failLatest = () => act(async () => latestSocket().fail());
const transition = (state: AppStateStatus) =>
  act(async () => {
    AppState.currentState = state;
    for (const listener of appStateListeners) listener(state);
  });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockHeaders = {};
  mockApi = {
    basePath: "https://jellyfin.example.com",
    accessToken: "test-token",
  };
  mockNetwork = { isConnected: true, serverConnected: false };
  TestSocket.instances = [];
  appStateListeners.clear();
  globalThis.WebSocket = TestSocket as unknown as typeof WebSocket;
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    writable: true,
    configurable: true,
  });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
afterAll(() => {
  globalThis.WebSocket = originalWebSocket;
  if (originalAppState)
    Object.defineProperty(AppState, "currentState", originalAppState);
});

const exhaustFastRetries = async () => {
  for (let i = 0; i < 5; i++) {
    await failLatest();
    await advance(10000);
  }
  await failLatest();
};

test("a twenty-minute outage keeps capped slow retries and recovers without relaunch", async () => {
  const view = await renderHook(useWebSocketContext, { wrapper });
  await exhaustFastRetries();
  expect(TestSocket.instances).toHaveLength(6);
  await advance(59999);
  expect(TestSocket.instances).toHaveLength(6);
  await advance(1);
  for (let i = 1; i < 20; i++) {
    await failLatest();
    await advance(60000);
  }
  expect(TestSocket.instances).toHaveLength(26);
  await act(async () => latestSocket().open());
  expect(view.result.current.isConnected).toBe(true);
  expect(mockRetryExhaustion).not.toHaveBeenCalled();
  // Opening a socket restores the fast window for its next interruption.
  await failLatest();
  await advance(10000);
  expect(TestSocket.instances).toHaveLength(27);
});

test("HTTP Retry recovery cancels a slow deadline and opens immediately with a fresh retry window", async () => {
  const view = await renderHook(useWebSocketContext, { wrapper });
  await exhaustFastRetries();
  const oldSocket = latestSocket();
  mockNetwork = { ...mockNetwork, serverConnected: true };
  await view.rerender(undefined);
  expect(TestSocket.instances).toHaveLength(7);
  // The server can still be finishing startup. Retry quickly after this miss.
  await failLatest();
  await advance(10000);
  expect(TestSocket.instances).toHaveLength(8);
  await act(async () => latestSocket().open());
  await advance(60000);
  expect(TestSocket.instances).toHaveLength(8);
  await act(async () => oldSocket.fail());
  expect(view.result.current.isConnected).toBe(true);
});

test.each([0, 1])(
  "HTTP recovery preserves a healthy socket in state %s",
  async (state) => {
    const view = await renderHook(useWebSocketContext, { wrapper });
    const socket = latestSocket();
    if (state === 1) await act(async () => socket.open());
    mockNetwork = { ...mockNetwork, serverConnected: true };
    await view.rerender(undefined);
    expect(TestSocket.instances).toHaveLength(1);
    expect(socket.close).not.toHaveBeenCalled();
    expect(view.result.current.isConnected).toBe(state === 1);
  },
);

test("logout cancels recovery and stale socket events cannot reconnect old credentials", async () => {
  const view = await renderHook(useWebSocketContext, { wrapper });
  await exhaustFastRetries();
  const oldSocket = latestSocket();
  mockApi = null;
  await view.rerender(undefined);
  mockNetwork = { ...mockNetwork, serverConnected: true };
  await view.rerender(undefined);
  await act(async () => oldSocket.fail());
  await advance(120000);
  expect(TestSocket.instances).toHaveLength(6);
  expect(view.result.current.isConnected).toBe(false);
});

test("provider teardown cancels slow retries and ignores late failures", async () => {
  const view = await renderHook(useWebSocketContext, { wrapper });
  await exhaustFastRetries();
  const oldSocket = latestSocket();
  await view.unmount();
  await act(async () => oldSocket.fail());
  await advance(120000);
  expect(TestSocket.instances).toHaveLength(6);
});

test("background without native playback cancels slow retries until foreground", async () => {
  const view = await renderHook(useWebSocketContext, { wrapper });
  await exhaustFastRetries();
  await transition("background");
  mockNetwork = { ...mockNetwork, serverConnected: true };
  await view.rerender(undefined);
  await advance(120000);
  expect(TestSocket.instances).toHaveLength(6);
  await transition("active");
  expect(TestSocket.instances).toHaveLength(7);
  await act(async () => latestSocket().open());
  expect(view.result.current.isConnected).toBe(true);
});

test("retained native PiP permits slow recovery, and releasing the lease stops it", async () => {
  const view = await renderHook(useWebSocketContext, { wrapper });
  const release = view.result.current.retainInBackground();
  await transition("background");
  await exhaustFastRetries();
  await advance(60000);
  expect(TestSocket.instances).toHaveLength(7);
  await failLatest();
  await act(async () => release());
  await advance(120000);
  expect(TestSocket.instances).toHaveLength(7);
  expect(view.result.current.isConnected).toBe(false);
});

test("a reachable server rejecting upgrades is reported once while slow retries continue", async () => {
  mockNetwork = { ...mockNetwork, serverConnected: true };
  await renderHook(useWebSocketContext, { wrapper });
  await exhaustFastRetries();
  await advance(0);
  expect(mockRetryExhaustion).toHaveBeenCalledTimes(1);
  await advance(60000);
  await failLatest();
  await advance(60000);
  expect(TestSocket.instances).toHaveLength(8);
  expect(mockRetryExhaustion).toHaveBeenCalledTimes(1);
});

// The home's rows come from the Home Screen Sections plugin, under keys of
// their own; one a watch on another device changed has to be asked again too.
test("UserDataChanged refreshes the plugin rows that follow watching, and only those", async () => {
  const sections = [
    {
      title: "Weiter ansehen / Als Nächstes",
      custom: { endpoint: "/HomeScreen/Section/ContinueWatchingNextUp" },
    },
    {
      title: "Zuletzt hinzugefügt in Filme",
      custom: { endpoint: "/HomeScreen/Section/rap-7a2175bccb1f1a94" },
    },
  ];
  const sectionsQuery = {
    queryKey: ["home", "homeScreenSections", "https://jellyfin.example.com"],
    state: { data: sections, dataUpdatedAt: 1 },
  };
  Object.assign(mockQueryClient, {
    getQueryCache: () => ({ findAll: () => [sectionsQuery] }),
  });
  await renderHook(useWebSocketContext, { wrapper });
  await act(async () => latestSocket().open());

  await act(async () =>
    latestSocket().onmessage?.({
      data: JSON.stringify({
        MessageType: "UserDataChanged",
        Data: { UserDataList: [{ ItemId: "1", Played: true }] },
      }),
    }),
  );
  await advance(1000);

  const refreshes = (row: unknown[]) =>
    mockQueryClient.invalidateQueries.mock.calls.some(
      ([filters]: [
        {
          queryKey?: unknown[];
          predicate?: (query: { queryKey: unknown[] }) => boolean;
        },
      ]) =>
        filters.predicate?.({ queryKey: row }) === true ||
        filters.queryKey?.every((part, i) => part === row[i]) === true,
    );
  expect(
    refreshes(["home", "custom", "0", "Weiter ansehen / Als Nächstes"]),
  ).toBe(true);
  expect(
    refreshes(["home", "custom", "1", "Zuletzt hinzugefügt in Filme"]),
  ).toBe(false);
});

// Chromium closed every socket that was given React Native's third argument.
test.each([
  ["ios", 3],
  ["web", 1],
] as const)(
  "on %s the socket is opened with %i arguments",
  async (OS, count) => {
    mockHeaders = { "X-Proxy": "secret" };
    stubReactNative({ OS });
    try {
      await renderHook(() => useWebSocketContext(), { wrapper });
      expect(latestSocket().args).toHaveLength(count);
    } finally {
      stubReactNative();
    }
  },
);
