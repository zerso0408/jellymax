import i18n from "i18next";
import { Platform } from "react-native";
import {
  ROW_ARROW_INSET,
  ROW_ARROW_SIZE,
  ROW_ARROW_STEP,
} from "@/constants/RowArrows";

/**
 * Arrows on the sides of a horizontal row under a mouse, in the browser and
 * the desktop app. A mouse wheel scrolls the page, and turning it sideways
 * over a row would trap the page under rows that fill it; a click on an arrow
 * moves the row instead. A trackpad still swipes the row, Shift and the wheel
 * still scroll it.
 *
 * One pair of buttons serves every row: the rows are FlashLists and scroll
 * views across many components, and all of them are a box that overflows
 * sideways in the page, which is what this looks for.
 */

/** Which arrows a row this far along shows: none at the end it is at. */
export const rowArrows = (
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
) => ({
  back: scrollLeft > 1,
  forward: scrollLeft + clientWidth < scrollWidth - 1,
});

/** How far one click moves a row this wide. */
export const rowArrowStep = (clientWidth: number) =>
  Math.round(clientWidth * ROW_ARROW_STEP);

const scrollsSideways = (element: HTMLElement) => {
  if (element.scrollWidth <= element.clientWidth + 1) return false;
  const style = getComputedStyle(element);
  return style.overflowX === "auto" || style.overflowX === "scroll";
};

/** The row under `target`: its nearest box that scrolls sideways. */
const rowAt = (target: EventTarget | null): HTMLElement | null => {
  let element = target as HTMLElement | null;
  while (element && element !== document.body) {
    if (scrollsSideways(element)) return element;
    element = element.parentElement;
  }
  return null;
};

const CHEVRON = (points: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${points}"/></svg>`;

const makeButton = (points: string) => {
  const button = document.createElement("button");
  button.type = "button";
  // Out of the tab order: the keyboard moves along a row card by card.
  button.tabIndex = -1;
  button.innerHTML = CHEVRON(points);
  Object.assign(button.style, {
    position: "fixed",
    zIndex: "1000",
    width: `${ROW_ARROW_SIZE}px`,
    height: `${ROW_ARROW_SIZE}px`,
    borderRadius: "50%",
    border: "1px solid rgba(255,255,255,0.15)",
    background: "rgba(20,20,20,0.75)",
    backdropFilter: "blur(8px)",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    padding: "0",
    boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
  });
  document.body.appendChild(button);
  return button;
};

const install = () => {
  const back = makeButton("15 18 9 12 15 6");
  const forward = makeButton("9 18 15 12 9 6");
  let row: HTMLElement | null = null;

  const place = () => {
    if (!row?.isConnected) {
      back.style.display = "none";
      forward.style.display = "none";
      row = null;
      return;
    }
    // Named as they show: the language may have changed since the last row.
    back.setAttribute("aria-label", i18n.t("common.scroll_back"));
    forward.setAttribute("aria-label", i18n.t("common.scroll_forward"));
    const box = row.getBoundingClientRect();
    const shows = rowArrows(row.scrollLeft, row.scrollWidth, row.clientWidth);
    const top = `${box.top + box.height / 2 - ROW_ARROW_SIZE / 2}px`;
    back.style.top = top;
    forward.style.top = top;
    back.style.left = `${box.left + ROW_ARROW_INSET}px`;
    forward.style.left = `${box.right - ROW_ARROW_INSET - ROW_ARROW_SIZE}px`;
    back.style.display = shows.back ? "flex" : "none";
    forward.style.display = shows.forward ? "flex" : "none";
  };

  const show = (next: HTMLElement | null) => {
    if (next === row) return;
    row?.removeEventListener("scroll", place);
    row = next;
    row?.addEventListener("scroll", place, { passive: true });
    place();
  };

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const target = event.target as Node | null;
    // Moving onto an arrow keeps its row.
    if (target === back || target === forward) return;
    if (back.contains(target) || forward.contains(target)) return;
    show(rowAt(event.target));
  });
  document.documentElement.addEventListener("pointerleave", () => show(null));
  // The page scrolling under the pointer moves the row away from its arrows.
  document.addEventListener("scroll", place, { capture: true, passive: true });
  window.addEventListener("resize", place);

  const move = (direction: 1 | -1) => () => {
    if (!row) return;
    row.scrollBy({
      left: direction * rowArrowStep(row.clientWidth),
      behavior: "smooth",
    });
  };
  back.addEventListener("click", move(-1));
  forward.addEventListener("click", move(1));
};

if (Platform.OS === "web" && typeof document !== "undefined") {
  install();
}
