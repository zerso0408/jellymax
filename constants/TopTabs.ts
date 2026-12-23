/**
 * How long after a page with top tabs opens its hidden tabs build their
 * content, unless one is looked at first (DeferredTopTab). Opening such a page
 * built every tab at once and held the switch to it for half a second; by now
 * the visible tab stands, and a swipe still finds the next one built.
 */
export const TOP_TAB_DEFER_MS = 800;
