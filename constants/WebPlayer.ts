/**
 * The control bar of the player in the web build and the desktop app
 * (components/video-player/controls/WebControlBar.tsx).
 */

/** The bar's icons. */
export const WEB_PLAYER_ICON_SIZE = 26;

export const WEB_PLAYER_VOLUME_WIDTH = 96;

/** Where the browser keeps the player's volume, 0 to 1. */
export const WEB_PLAYER_VOLUME_KEY = "webPlayerVolume";

/** What sound comes back at when it was turned all the way down. */
export const WEB_PLAYER_VOLUME_AFTER_SILENCE = 0.5;

/** How far from the bottom the skip buttons stand clear of the bar. */
export const WEB_PLAYER_BAR_CLEARANCE = 104;

/** The episodes over the player: how wide, and how high of the window. */
export const WEB_PLAYER_EPISODES_WIDTH = 460;
export const WEB_PLAYER_EPISODES_MAX_HEIGHT = 0.7;

/**
 * Intro and credits in the timeline. See-through, so the part already played
 * still reads lighter than what is to come.
 */
export const WEB_PLAYER_SEGMENT_COLOR = "rgba(250, 204, 21, 0.75)";
