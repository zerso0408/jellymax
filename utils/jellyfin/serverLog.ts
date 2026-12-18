export type ServerLogLevel = "debug" | "info" | "warning" | "error";

export interface ServerLogEntry {
  /** Its place in the file, counted from the start. */
  id: number;
  level: ServerLogLevel;
  /** As the server wrote it, without the time zone. */
  time: string;
  /** The message, with the lines of a stack trace under it. */
  text: string;
}

// [2026-12-18 20:06:11.123 +01:00] [INF] [42] Emby.Server: The message
const ENTRY_START =
  /^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})[^\]]*\] \[([A-Z]{3})\] (?:\[\d+\] )?(.*)$/;

const LEVELS: Record<string, ServerLogLevel> = {
  VRB: "debug",
  DBG: "debug",
  INF: "info",
  WRN: "warning",
  ERR: "error",
  FTL: "error",
};

/**
 * The entries of a Jellyfin log file, newest first. A line that starts no
 * entry of its own, a stack trace's, belongs to the one above it. Files in
 * another format, ffmpeg's, come out as a single entry.
 */
export const parseServerLog = (content: string): ServerLogEntry[] => {
  const entries: (Omit<ServerLogEntry, "text"> & { lines: string[] })[] = [];
  for (const line of content.split(/\r?\n/)) {
    const start = ENTRY_START.exec(line);
    if (start) {
      entries.push({
        id: entries.length,
        level: LEVELS[start[2]] ?? "info",
        time: start[1],
        lines: [start[3]],
      });
    } else if (entries.length > 0) {
      entries[entries.length - 1].lines.push(line);
    } else if (line.trim()) {
      entries.push({ id: 0, level: "info", time: "", lines: [line] });
    }
  }
  return entries
    .map(({ lines, ...entry }) => ({
      ...entry,
      text: lines.join("\n").trimEnd(),
    }))
    .reverse();
};

export const isProblem = ({ level }: ServerLogEntry): boolean =>
  level === "warning" || level === "error";
