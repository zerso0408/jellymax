/**
 * The pointer's hover on iPad and Mac: how much what it rests on grows. A
 * card's growth has to fit in `CARD_VERTICAL_PADDING`, or its row clips it.
 */
export const HOVER_SCALE = 1.04;

/** For what spans the window or a column, where 4% would be a jump. */
export const HOVER_SCALE_WIDE = 1.012;

/** For the app's buttons. */
export const HOVER_SCALE_BUTTON = 1.02;

/** The spring in and out: quick, with a hint of overshoot. */
export const HOVER_SPRING = { stiffness: 320, damping: 22, mass: 0.8 } as const;

/**
 * How long the right-click gesture has to be held on a build without our
 * gesture handler patch, which acts on the right button at once: never, so that
 * there an ordinary click is not taken for a right one.
 */
export const CONTEXT_CLICK_UNPATCHED_MS = 3_600_000;

/** How long the card a menu was asked for on stays the anchor of its sheet. */
export const MENU_ANCHOR_LIFETIME_MS = 1000;
