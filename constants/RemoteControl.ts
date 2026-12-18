/**
 * How often the remote control pages ask what the devices play: soon enough
 * that a pause made at the TV shows while the phone is still in hand.
 */
export const REMOTE_SESSIONS_POLL_MS = 3_000;

/**
 * How long after a command the sessions are asked for again. The device has to
 * act on it and report back to the server first.
 */
export const REMOTE_COMMAND_REFRESH_MS = 800;

/** How long typing rests before the remote control searches the library. */
export const REMOTE_SEARCH_DEBOUNCE_MS = 300;

/** How many titles the remote control lists, found or to continue. */
export const REMOTE_TITLES_LIMIT = 20;
