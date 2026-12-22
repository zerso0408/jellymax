import axios from "axios";
import { Platform } from "react-native";
import { nativeHttp } from "./nativeHttp";

const page = globalThis as unknown as { window?: object };

describe("nativeHttp", () => {
  const originalWindow = page.window;

  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "web");
  });
  afterEach(() => {
    page.window = originalWindow;
    jest.restoreAllMocks();
  });

  it("changes nothing in a browser tab", () => {
    page.window = {};
    expect(nativeHttp()).toEqual({});
  });

  it("changes nothing on a phone", () => {
    page.window = { __TAURI_INTERNALS__: {} };
    jest.replaceProperty(Platform, "OS", "ios");
    expect(nativeHttp()).toEqual({});
  });

  it("sends through the desktop app, with the headers as given", async () => {
    page.window = { __TAURI_INTERNALS__: {} };
    const send = jest.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(JSON.stringify({ version: "3.5.2" }), { status: 200 }),
    );

    const { data } = await axios.get("https://seerr.example/api/v1/status", {
      headers: { "X-Api-Key": "test-key" },
      ...nativeHttp(send),
    });

    expect(data).toEqual({ version: "3.5.2" });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://seerr.example/api/v1/status");
    expect(init?.headers).toMatchObject({ "X-Api-Key": "test-key" });
  });
});
