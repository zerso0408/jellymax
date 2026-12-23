/**
 * The music and audiobook players and a book's page in a browser or desktop
 * window. They put the cover beside the rest there, where a phone stacks them.
 */

/** The narrowest window that gets the layouts in two columns. */
export const WEB_AUDIO_MIN_WINDOW = 800;

/** How wide a player and a book's page get, centred in the window. */
export const WEB_AUDIO_MAX_WIDTH = 1200;

/**
 * The narrowest window whose player bar holds the extras, the transport and
 * the volume in one row; below it the transport has a row of its own. An
 * iPad upright (820 to 1032 wide) overlapped them.
 */
export const WEB_AUDIO_ONE_ROW_BAR_MIN_WINDOW = 1100;

/** A book's cover on its page, and at most in the player. */
export const WEB_BOOK_COVER_SIZE = 280;
export const WEB_PLAYER_COVER_MAX = 460;

/** The cover above the text, in a window too narrow for two columns. */
export const WEB_NARROW_COVER_MAX = 300;

/** What the player keeps under the cover for the title and the rest. */
export const WEB_PLAYER_COVER_TEXT_HEIGHT = 170;

/** The chapters or the queue beside the cover. */
export const WEB_PLAYER_PANEL_MAX_WIDTH = 520;

/** How far a line of a description runs before it is hard to read. */
export const WEB_BOOK_TEXT_MAX_WIDTH = 760;

/** The mini player over the pages. */
export const WEB_MINI_PLAYER_MAX_WIDTH = 760;
export const WEB_MINI_PLAYER_HEIGHT = 64;
export const WEB_MINI_PLAYER_ARTWORK = 44;
export const WEB_MINI_PLAYER_MARGIN = 16;
/** Below this the mini player leaves out the volume. */
export const WEB_MINI_PLAYER_VOLUME_MIN_WINDOW = 640;

/** The cover asked for to be blurred behind a page, in pixels. */
export const WEB_BACKDROP_IMAGE_SIZE = 240;

/** How far the arrow keys move a song, in seconds. */
export const WEB_MUSIC_KEY_SEEK_SECONDS = 10;
