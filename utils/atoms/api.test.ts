import { getDefaultStore } from "jotai";
import { storage } from "@/utils/mmkv";

jest.mock("@/utils/customHeaders", () =>
  jest.requireActual("@/test-utils/customHeaders").customHeadersModule(),
);

// The server lists a session under the name in this header: the dashboard
// went on calling the app Streamyfin after it had been renamed.
test("a launch with a saved session names itself JellyMax to the server", () => {
  storage.set("serverUrl", "https://jellyfin.example");
  storage.set("token", "token-1");
  // Required after the session is saved: the module reads it on load.
  const { apiAtom } = require("./api") as typeof import("./api");

  const header = getDefaultStore().get(apiAtom)?.authorizationHeader;

  expect(header).toContain('Client="JellyMax"');
});
