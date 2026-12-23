/**
 * The settings' categories beside their page
 * (components/common/WebSidebar.tsx): their width, and the narrowest window
 * that gets sidebars rather than the phone's layout.
 */
export const WEB_SIDEBAR_WIDTH = 232;
export const WEB_SIDEBAR_MIN_WINDOW = 800;

/**
 * How wide a page of settings rows gets beside the sidebar: across a whole
 * desktop window a row's switch stands far from its label.
 */
export const WEB_SETTINGS_MAX_WIDTH = 792;

/** Kept between the header and a page of the More tab, as above the entries. */
export const WEB_SIDEBAR_PAGE_TOP = 12;

/**
 * The app's sidebar on a wide iPad and in a browser or desktop window (components/navigation/AppSidebar.tsx),
 * which takes the tab bar's place: its width, and the size of its icons.
 */
export const APP_SIDEBAR_WIDTH = 264;
export const APP_SIDEBAR_ICON_SIZE = 20;

/** Behind the picked row of the app's sidebar: Apple's sidebars' soft gray. */
export const APP_SIDEBAR_SELECTED_FILL = "rgba(255,255,255,0.16)";
/**
 * How long the app's sidebar waits between selecting the More tab and opening
 * a page in it: a tab shown for the first time builds its navigator first.
 */
export const APP_SIDEBAR_MORE_PAGE_DELAY_MS = 50;

/** Where the device keeps whether the app's sidebar is hidden. */
export const APP_SIDEBAR_HIDDEN_KEY = "appSidebarHidden";

/**
 * How long the app's sidebar takes to slide in or out, the page beside it
 * moving with it: a critically damped spring, as iOS moves its own panels,
 * easing in and out. The bezier curve before it set off at full speed and
 * felt abrupt.
 */
export const APP_SIDEBAR_ANIMATION_MS = 450;

/**
 * How far in, of the whole way, the sliding sidebar counts as arrived and the
 * page beside it is narrowed: the band it leaves at the right is under two
 * points. The spring's own end comes long after the eye sees it still, and the
 * page waited for it: what stands at its right edge (the search's buttons)
 * stayed out of the window that long.
 */
export const APP_SIDEBAR_ARRIVED_PROGRESS = 0.995;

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
/**
 * How dark the page goes under the app's sidebar where it lies over it, an
 * iPad held upright: the opacity of the black laid over the page.
 */
export const APP_SIDEBAR_OVERLAY_DIM = 0.35;
