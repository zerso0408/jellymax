import { MENU_ANCHOR_LIFETIME_MS } from "@/constants/Hover";

let anchor: { tag: number; at: number } | null = null;

/**
 * Remembers the view a menu is being opened from, so `useActionSheet` can put
 * the sheet next to it on iPad and Mac rather than in the middle of the window.
 * The sheet is opened by a screen or a list a few components up, some of them
 * after a render, hence a note on the side rather than an argument.
 */
export const noteMenuAnchor = (tag: number | null) => {
  anchor = tag === null ? null : { tag, at: Date.now() };
};

/**
 * The view noted just now, once. An older note belongs to a menu that opened
 * something else than a sheet.
 */
export const takeMenuAnchor = (): number | undefined => {
  const noted = anchor;
  anchor = null;
  return noted && Date.now() - noted.at < MENU_ANCHOR_LIFETIME_MS
    ? noted.tag
    : undefined;
};

let sheetOpen = false;

/** `useActionSheet` says when a sheet opens and when it is answered. */
export const setMenuSheetOpen = (open: boolean) => {
  sheetOpen = open;
};

/**
 * Whether a press only closes the sheet. Since iOS 26 a click beside a popover
 * also reaches what lies under it, which opened some other title. One press at
 * most: a sheet that never reports its end must not leave the cards dead.
 */
export const pressClosesMenuSheet = () => {
  const closes = sheetOpen;
  sheetOpen = false;
  return closes;
};
