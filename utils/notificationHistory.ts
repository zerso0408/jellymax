import type { Api } from "@jellyfin/sdk";
import {
  PUSH_HISTORY_PATH,
  PUSH_HISTORY_SEEN_PATH,
} from "@/constants/Notifications";

/** What a notification was about, as the push-notifications plugin names it. */
export type PushNotificationKind =
  | "Episode"
  | "Request"
  | "RequestApproved"
  | "RequestDeclined"
  | "NewRequest"
  | "Watchlist"
  | "Other";

/** One notification the person was sent. */
export type PushNotificationEntry = {
  /** A key for lists: the plugin keeps no id. */
  key: string;
  /** When it was sent, in ms since the epoch. */
  time: number;
  kind: PushNotificationKind;
  title: string;
  body: string;
  /** What a tap opens, the same data the push carried; see notificationRoute. */
  data: Record<string, string>;
};

const KINDS: readonly PushNotificationKind[] = [
  "Episode",
  "Request",
  "RequestApproved",
  "RequestDeclined",
  "NewRequest",
  "Watchlist",
];

// ASP.NET answers in camelCase, but a server configured otherwise sends PascalCase.
const field = (row: Record<string, unknown>, key: string): unknown =>
  row[key] ?? row[key[0].toUpperCase() + key.slice(1)];

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

const kindOf = (value: unknown): PushNotificationKind =>
  KINDS.find((kind) => kind === value) ?? "Other";

const dataOf = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== "object") return {};
  const data: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" && entry.length > 0) data[key] = entry;
  }
  return data;
};

/**
 * The plugin's answer read defensively: a row without a time it can place, or without
 * anything to say, is left out rather than shown blank.
 */
export const toNotificationEntries = (
  data: unknown,
): PushNotificationEntry[] => {
  if (!Array.isArray(data)) return [];
  const entries: PushNotificationEntry[] = [];
  for (const [index, row] of data.entries()) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const raw = text(field(record, "time"));
    // The plugin writes UTC times without a zone (DateTime.UtcNow): read them as UTC.
    const time = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw}Z`);
    const title = text(field(record, "title"));
    const body = text(field(record, "body"));
    if (!Number.isFinite(time) || (!title && !body)) continue;
    entries.push({
      key: `${time}-${index}`,
      time,
      kind: kindOf(field(record, "kind")),
      title,
      body,
      data: dataOf(field(record, "data")),
    });
  }
  return entries.sort((a, b) => b.time - a.time);
};

export const getNotificationHistory = async (
  api: Api,
): Promise<PushNotificationEntry[]> =>
  toNotificationEntries((await api.pluginGet<unknown>(PUSH_HISTORY_PATH)).data);

/**
 * Tells the plugin the person opened the list, so the count it puts on the app icon with the
 * next push starts from there. An older plugin answers 404; that is no error to report.
 */
export const markNotificationHistorySeen = async (api: Api): Promise<void> => {
  try {
    await api.pluginPost(PUSH_HISTORY_SEEN_PATH, {});
  } catch {
    // The icon then counts from the last visit the plugin knows of, until the next one.
  }
};

/** How many were sent after the person last opened the list. */
export const unreadCount = (
  entries: readonly PushNotificationEntry[] | undefined,
  seenAt: number | undefined,
): number => entries?.filter((entry) => entry.time > (seenAt ?? 0)).length ?? 0;

export type NotificationDay = {
  /** "today", "yesterday", or the day's start in ms for an older one. */
  day: "today" | "yesterday" | number;
  data: PushNotificationEntry[];
};

const startOfDay = (time: number): number => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

/** The list in days, in the device's time zone, newest first. */
export const groupByDay = (
  entries: readonly PushNotificationEntry[],
  now: number,
): NotificationDay[] => {
  const today = startOfDay(now);
  const yesterday = startOfDay(today - 1);
  const days: NotificationDay[] = [];
  for (const entry of entries) {
    const start = startOfDay(entry.time);
    const day =
      start >= today ? "today" : start === yesterday ? "yesterday" : start;
    const last = days[days.length - 1];
    if (last?.day === day) last.data.push(entry);
    else days.push({ day, data: [entry] });
  }
  return days;
};
