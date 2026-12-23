import {
  POPOVER_MENU_ANCHOR_GAP,
  POPOVER_MENU_EDGE_MARGIN,
} from "@/constants/PopoverMenu";

export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };

/**
 * Where a menu of `menu` size goes for `anchor`, in a window of `window` size:
 * under the anchor, its left edges aligned, as a desktop menu opens. Above it
 * when there is more room there, and pushed in from any edge it would cross.
 * A point (a right click) is an anchor with no size.
 */
export const placePopover = (
  anchor: Rect,
  menu: Size,
  window: Size,
): { left: number; top: number; maxHeight: number } => {
  const margin = POPOVER_MENU_EDGE_MARGIN;
  const gap = anchor.width || anchor.height ? POPOVER_MENU_ANCHOR_GAP : 0;

  const below = window.height - margin - (anchor.y + anchor.height + gap);
  const above = anchor.y - gap - margin;
  const opensBelow = menu.height <= below || below >= above;
  const room = Math.max(0, opensBelow ? below : above);
  const height = Math.min(menu.height, room);
  const top = opensBelow
    ? anchor.y + anchor.height + gap
    : anchor.y - gap - height;

  const left = Math.min(
    Math.max(margin, anchor.x),
    Math.max(margin, window.width - margin - menu.width),
  );

  return { left, top, maxHeight: room };
};

/**
 * The next row the arrow keys land on, `step` rows on, skipping the disabled
 * ones and wrapping at the ends. From no row, down takes the first and up the
 * last. Undefined when no row can be chosen.
 */
export const nextEnabledIndex = (
  disabled: boolean[],
  current: number | undefined,
  step: 1 | -1,
): number | undefined => {
  const count = disabled.length;
  if (!disabled.some((d) => !d)) return undefined;
  let index = current ?? (step === 1 ? -1 : count);
  for (let tries = 0; tries < count; tries++) {
    index = (index + step + count) % count;
    if (!disabled[index]) return index;
  }
  return undefined;
};
