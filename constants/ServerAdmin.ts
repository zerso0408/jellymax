/**
 * How often the server pages ask for the scheduled tasks while one runs, and
 * while none does: often enough for a progress bar, then only to notice a task
 * the server or another administrator started.
 */
export const TASKS_POLL_RUNNING_MS = 1_500;
export const TASKS_POLL_IDLE_MS = 5_000;

/**
 * How often the server page asks for the server's state. A restart shows as a
 * failed request and then an answered one, so this is also how soon the page
 * notices the server is back.
 */
export const SERVER_INFO_POLL_MS = 5_000;

/** The key of Jellyfin's own "Scan Media Library" task, the same on every server. */
export const LIBRARY_SCAN_TASK_KEY = "RefreshLibrary";

/** From this share of a disk in use, its bar turns red. */
export const DISK_NEARLY_FULL_RATIO = 0.9;

/** Entries of the activity log asked for at a time. */
export const ACTIVITY_PAGE_SIZE = 50;

/**
 * The largest log file the app opens. The server only sends a file whole, and
 * one with debug logging on grows past what a phone should hold in memory.
 */
export const LOG_FILE_MAX_BYTES = 30_000_000;

/** How many entries of a log file are listed, the newest ones. */
export const LOG_ENTRIES_SHOWN = 1_000;
