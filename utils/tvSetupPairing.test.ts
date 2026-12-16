import {
  encodeTVSetupAnswer,
  encodeTVSetupRequest,
  parseTVSetupAnswer,
  parseTVSetupLink,
  parseTVSetupRequest,
  tvSetupKey,
  tvSetupLink,
} from "./tvSetupPairing";

const KEY = "0123456789abcdef0123456789abcdef";

describe("the TV setup link", () => {
  test("reads back what the TV puts in its QR code", () => {
    const link = tvSetupLink({ host: "192.168.1.20", port: 50000, key: KEY });
    expect(parseTVSetupLink(link)).toEqual({
      host: "192.168.1.20",
      port: 50000,
      key: KEY,
    });
  });

  test("reads it as Expo Router hands it over, without the scheme", () => {
    expect(
      parseTVSetupLink(`/tv-setup?host=10.0.0.5&port=1234&key=${KEY}`),
    ).toEqual({ host: "10.0.0.5", port: 1234, key: KEY });
  });

  // The phone sends to the address in the code: a code someone printed must
  // not send it to a host on the internet.
  test("refuses an address outside the home network", () => {
    for (const host of ["8.8.8.8", "example.com", "192.168.1", "300.1.1.1"]) {
      expect(
        parseTVSetupLink(`jellymax://tv-setup?host=${host}&port=1&key=${KEY}`),
      ).toBeNull();
    }
  });

  test("refuses a bad port or key, and other codes", () => {
    expect(
      parseTVSetupLink(`jellymax://tv-setup?host=10.0.0.5&port=0&key=${KEY}`),
    ).toBeNull();
    expect(
      parseTVSetupLink("jellymax://tv-setup?host=10.0.0.5&port=80&key=short"),
    ).toBeNull();
    expect(
      parseTVSetupLink("https://example.com/web/#/quickconnect?code=1"),
    ).toBeNull();
  });

  test("makes a key of 32 hex digits from 16 bytes", () => {
    expect(tvSetupKey(new Uint8Array(16).fill(171))).toBe("ab".repeat(16));
  });
});

describe("the TV setup messages", () => {
  test("carry the server to the TV that holds the key", () => {
    const message = encodeTVSetupRequest({
      key: KEY,
      serverUrl: "http://192.168.1.2:8096",
    });
    expect(parseTVSetupRequest(message, KEY)).toEqual({
      key: KEY,
      serverUrl: "http://192.168.1.2:8096",
    });
    expect(parseTVSetupRequest(message, "f".repeat(32))).toBeNull();
  });

  test("refuse a server that is no web address", () => {
    const message = encodeTVSetupRequest({ key: KEY, serverUrl: "file:///x" });
    expect(parseTVSetupRequest(message, KEY)).toBeNull();
    expect(parseTVSetupRequest("not json", KEY)).toBeNull();
  });

  test("carry the code or the failure back", () => {
    expect(
      parseTVSetupAnswer(
        encodeTVSetupAnswer({ key: KEY, code: "123 456" }),
        KEY,
      ),
    ).toEqual({ key: KEY, code: "123456" });
    expect(
      parseTVSetupAnswer(
        encodeTVSetupAnswer({ key: KEY, error: "quick-connect-off" }),
        KEY,
      ),
    ).toEqual({ key: KEY, error: "quick-connect-off" });
    expect(
      parseTVSetupAnswer(
        encodeTVSetupAnswer({ key: KEY, code: "1" }),
        "0".repeat(32),
      ),
    ).toBeNull();
  });
});
