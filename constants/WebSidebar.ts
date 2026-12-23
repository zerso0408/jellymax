/**
 * The sidebar of the Libraries and More tabs in a browser or desktop window,
 * and on a wide iPad (components/common/WebSidebar.tsx): its width, open and folded to its icons,
 * and the narrowest window that gets it rather than the phone's layout.
 */
export const WEB_SIDEBAR_WIDTH = 232;
export const WEB_SIDEBAR_COLLAPSED_WIDTH = 61;
export const WEB_SIDEBAR_MIN_WINDOW = 800;

/** Where the browser keeps whether the sidebar is folded. */
export const WEB_SIDEBAR_COLLAPSED_KEY = "webSidebarCollapsed";

/**
 * How wide a page of settings rows gets beside the sidebar: across a whole
 * desktop window a row's switch stands far from its label.
 */
export const WEB_SETTINGS_MAX_WIDTH = 792;

/** Kept between the header and a page of the More tab, as above the entries. */
export const WEB_SIDEBAR_PAGE_TOP = 12;

/**
 * The app's sidebar on a wide iPad (components/navigation/AppSidebar.tsx),
 * which takes the tab bar's place: its width, and the size of its icons.
 */
export const APP_SIDEBAR_WIDTH = 264;
export const APP_SIDEBAR_ICON_SIZE = 20;
/**
 * How long the app's sidebar waits between selecting the More tab and opening
 * a page in it: a tab shown for the first time builds its navigator first.
 */
export const APP_SIDEBAR_MORE_PAGE_DELAY_MS = 50;

/** Where the iPad keeps whether the app's sidebar is hidden. */
export const APP_SIDEBAR_HIDDEN_KEY = "appSidebarHidden";

/**
 * How long the app's sidebar takes to slide in or out, the page beside it
 * moving with it: a critically damped spring, as iOS moves its own panels,
 * easing in and out. The bezier curve before it set off at full speed and
 * felt abrupt.
 */
export const APP_SIDEBAR_ANIMATION_MS = 450;

/**
 * The strip at the screen's left edge a swipe brings the app's sidebar out
 * of, where a page offers the ☰ (a back button's page leaves the edge to the
 * system's back swipe). Narrow enough to clear the floating ☰ beside it.
 */
export const APP_SIDEBAR_EDGE_SWIPE_WIDTH = 16;
/**
 * How far a swipe has to bring the sidebar (a share of its width), or how
 * fast it has to be let go (points a second), for it to finish the move.
 */
export const APP_SIDEBAR_SWIPE_SHARE = 0.4;
export const APP_SIDEBAR_SWIPE_FLING_VELOCITY = 500;
