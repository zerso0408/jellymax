import NetInfo from "@react-native-community/netinfo";
import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { jellyfinProbe } from "@/utils/serverUrl/probes/jellyfin";
import {
  NetworkStatusProvider,
  useNetworkStatus,
} from "./NetworkStatusProvider";

const mockProbe = jest.mocked(jellyfinProbe);

let mockNetState = { isConnected: true };

const mockAddEventListener = NetInfo.addEventListener as jest.Mock;

jest.mock("@/providers/JellyfinProvider", () => ({
  apiAtom: jest
    .requireActual("jotai")
    .atom({ basePath: "https://jellyfin.example.com" }),
}));

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const ServerState = () => (
  <Text>{String(useNetworkStatus().serverConnected)}</Text>
);

let retry: () => Promise<void> = async () => undefined;

const DeviceState = () => {
  const status = useNetworkStatus();
  retry = status.retryCheck;
  return <Text>{`device:${status.isConnected}`}</Text>;
};

const mount = async () => {
  await render(
    <QueryClientProvider client={new QueryClient()}>
      <NetworkStatusProvider>
        <ServerState />
        <DeviceState />
      </NetworkStatusProvider>
    </QueryClientProvider>,
  );
  await act(async () => {});
};

describe("NetworkStatusProvider", () => {
  beforeEach(() => {
    mockProbe.mockReset();
    mockProbe.mockResolvedValue({ status: "ok" });
    mockNetState = { isConnected: true };
    // Like the real library, a new subscriber is handed the current state at once.
    mockAddEventListener.mockReset();
    mockAddEventListener.mockImplementation(
      (handler: (state: { isConnected: boolean }) => void) => {
        handler(mockNetState);
        return () => undefined;
      },
    );
  });

  // The subscription already delivers the current state, so a separate
  // NetInfo.fetch() sent every probe twice.
  it("probes the server once when it subscribes while connected", async () => {
    await mount();

    expect(mockProbe).toHaveBeenCalledTimes(1);
  });

  it("reports the server unreachable while the device is offline", async () => {
    mockNetState = { isConnected: false };
    mockProbe.mockResolvedValue({ status: "unreachable" });

    await mount();

    expect(screen.getByText("false")).toBeTruthy();
    expect(screen.getByText("device:false")).toBeTruthy();
  });

  // The iOS Simulator, and a device whose network changed under it, can keep
  // answering "not connected" while every request goes through: the whole app
  // then showed "No internet" and the audiobooks their downloads only.
  it("counts the device online when the server answers despite NetInfo", async () => {
    mockNetState = { isConnected: false };

    await mount();

    expect(mockProbe).toHaveBeenCalledTimes(1);
    expect(screen.getByText("true")).toBeTruthy();
    expect(screen.getByText("device:true")).toBeTruthy();
  });

  it("reads the network again on retry", async () => {
    mockNetState = { isConnected: false };
    mockProbe.mockResolvedValue({ status: "unreachable" });
    await mount();
    expect(screen.getByText("device:false")).toBeTruthy();

    (NetInfo.refresh as jest.Mock).mockResolvedValueOnce({ isConnected: true });
    mockProbe.mockResolvedValue({ status: "ok" });
    await act(async () => {
      await retry();
    });

    expect(NetInfo.refresh).toHaveBeenCalled();
    expect(screen.getByText("true")).toBeTruthy();
    expect(screen.getByText("device:true")).toBeTruthy();
  });
});
