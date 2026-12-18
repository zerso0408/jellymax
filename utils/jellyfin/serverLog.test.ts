import { isProblem, parseServerLog } from "./serverLog";

const LOG = [
  "[2026-12-18 20:06:11.123 +01:00] [INF] [42] Emby.Server: Started",
  "[2026-12-18 20:06:12.000 +01:00] [ERR] [7] Jellyfin.Api: It broke",
  "System.Exception: boom",
  "   at Somewhere()",
  "[2026-12-18 20:06:13.000 +01:00] [WRN] Slow",
  "",
].join("\r\n");

test("lists the newest entry first, a stack trace with its error", () => {
  expect(parseServerLog(LOG)).toEqual([
    { id: 2, level: "warning", time: "2026-12-18 20:06:13", text: "Slow" },
    {
      id: 1,
      level: "error",
      time: "2026-12-18 20:06:12",
      text: "Jellyfin.Api: It broke\nSystem.Exception: boom\n   at Somewhere()",
    },
    {
      id: 0,
      level: "info",
      time: "2026-12-18 20:06:11",
      text: "Emby.Server: Started",
    },
  ]);
});

test("tells the warnings and errors from the rest", () => {
  expect(parseServerLog(LOG).filter(isProblem)).toHaveLength(2);
});

test("keeps a file in another format in one piece, an empty one empty", () => {
  expect(
    parseServerLog("ffmpeg version 8\nStream #0").map((e) => e.text),
  ).toEqual(["ffmpeg version 8\nStream #0"]);
  expect(parseServerLog("\n")).toEqual([]);
});
