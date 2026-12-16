import {
  encodeTVSetupAnswer,
  encodeTVSetupRequest,
} from "@/utils/tvSetupPairing";
import { listenForTVSetup, sendTVSetup } from "@/utils/tvSetupSocket";

type Sender = { address: string; port: number };
type Sent = { payload: string; port: number; address: string };

// A socket the spec drives: what it sends is recorded, what it receives the
// spec hands to `receive`.
class MockSocket {
  sent: Sent[] = [];
  closed = false;
  handlers: Record<string, (...args: unknown[]) => void> = {};
  on(event: string, handler: (...args: unknown[]) => void) {
    this.handlers[event] = handler;
  }
  bind(_port: number, callback: () => void) {
    callback();
  }
  address() {
    return { address: "0.0.0.0", port: 50000, family: "IPv4" };
  }
  send(
    payload: string,
    _offset: undefined,
    _length: undefined,
    port: number,
    address: string,
  ) {
    this.sent.push({ payload, port, address });
  }
  close() {
    this.closed = true;
  }
  receive(payload: string, from: Sender) {
    this.handlers.message?.(payload, from);
  }
}
let mockSockets: MockSocket[] = [];
jest.mock("react-native-udp", () => ({
  __esModule: true,
  default: {
    createSocket: () => {
      const socket = new MockSocket();
      mockSockets.push(socket);
      return socket;
    },
  },
}));

const KEY = "0123456789abcdef0123456789abcdef";
const PHONE = { address: "192.168.1.30", port: 61000 };
const TV = { host: "192.168.1.20", port: 50000, key: KEY };

describe("the TV setup socket", () => {
  beforeEach(() => {
    mockSockets = [];
  });

  test("the TV takes the first phone with the key and answers it", async () => {
    const onRequest = jest.fn();
    const listener = await listenForTVSetup(KEY, onRequest);
    const socket = mockSockets[0];
    const request = encodeTVSetupRequest({ key: KEY, serverUrl: "http://s" });

    socket.receive(
      encodeTVSetupRequest({ key: "f".repeat(32), serverUrl: "http://evil" }),
      { address: "192.168.1.66", port: 1 },
    );
    socket.receive(request, PHONE);
    socket.receive(request, { address: "192.168.1.66", port: 1 });
    expect(onRequest).toHaveBeenCalledTimes(1);
    expect(onRequest).toHaveBeenCalledWith({ key: KEY, serverUrl: "http://s" });

    listener.answer({ code: "123456" });
    // The phone repeats until it hears back: the repeat gets the answer again.
    socket.receive(request, PHONE);
    expect(socket.sent).toHaveLength(2);
    expect(socket.sent.every((sent) => sent.address === PHONE.address)).toBe(
      true,
    );
    expect(JSON.parse(socket.sent[0].payload).code).toBe("123456");
    expect(listener.port).toBe(50000);
  });

  test("the phone resends until the TV answers, and takes only the TV's answer", async () => {
    jest.useFakeTimers();
    try {
      const answer = sendTVSetup(TV, "http://192.168.1.2:8096");
      const socket = mockSockets[0];
      jest.advanceTimersByTime(2000);
      expect(socket.sent).toHaveLength(3);
      expect(socket.sent[0]).toMatchObject({ address: TV.host, port: TV.port });

      const reply = encodeTVSetupAnswer({ key: KEY, code: "654321" });
      socket.receive(reply, { address: "192.168.1.66", port: TV.port });
      socket.receive(reply, { address: TV.host, port: TV.port });

      await expect(answer).resolves.toEqual({ key: KEY, code: "654321" });
      expect(socket.closed).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  test("the phone gives up when the TV never answers", async () => {
    jest.useFakeTimers();
    try {
      const answer = sendTVSetup(TV, "http://s");
      jest.advanceTimersByTime(60_000);
      await expect(answer).rejects.toThrow("timeout");
      expect(mockSockets[0].closed).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
