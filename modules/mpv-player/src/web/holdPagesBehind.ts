import { holdWindow } from "@/utils/desktop/heldWindow";
import { PLAYER_SCREEN_TEST_ID } from "./punchThrough";

/** A window that left full screen has its size once it was still this long. */
const SETTLED_AFTER_MS = 300;
/** And the pages follow the window by then, should it stay in full screen. */
const LET_GO_AFTER_MS = 5000;

/**
 * Keeps the pages under the player at the size they have, while it is open.
 * They stay mounted there, and laid every row of posters out again each time
 * the window changed: going full screen, which resizes the window twice, stood
 * still for seconds. Gives back what lets them go.
 */
export const holdPagesBehind = (element: HTMLElement): (() => void) => {
  const view = element.ownerDocument.defaultView;
  const body = element.ownerDocument.body;
  if (!view) return () => {};
  const held = { width: view.innerWidth, height: view.innerHeight };
  const undo: (() => void)[] = [holdWindow()];

  let node: HTMLElement | null = element.closest<HTMLElement>(
    `[data-testid="${PLAYER_SCREEN_TEST_ID}"]`,
  );
  while (node?.parentElement && node !== body && node.parentElement !== body) {
    for (const sibling of Array.from(node.parentElement.children)) {
      if (sibling === node) continue;
      const { style, offsetWidth, offsetHeight } = sibling as HTMLElement;
      if (!offsetWidth || !offsetHeight) continue;
      const { width, height, flex } = style;
      style.width = `${offsetWidth}px`;
      style.height = `${offsetHeight}px`;
      style.flex = "none";
      undo.push(() => {
        style.width = width;
        style.height = height;
        style.flex = flex;
      });
    }
    node = node.parentElement;
  }

  const letGo = () => {
    for (const step of undo.splice(0).reverse()) step();
  };
  const back = () =>
    view.innerWidth === held.width && view.innerHeight === held.height;
  const fillsScreen = () =>
    view.innerWidth >= view.screen.width &&
    view.innerHeight >= view.screen.height;
  return () => {
    if (!fillsScreen()) {
      letGo();
      return;
    }
    // Leaving the player leaves full screen, a moment later and over a size in
    // between: let go before, the pages would be laid out for each of them.
    // The wait goes by the window, since taking the player down can outlast
    // any short timer.
    let timer = setTimeout(done, LET_GO_AFTER_MS);
    function done() {
      clearTimeout(timer);
      view?.removeEventListener("resize", onResize);
      // React Native's own size follows from the same resize, after this.
      setTimeout(letGo, 0);
    }
    function onResize() {
      if (back()) {
        done();
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(done, SETTLED_AFTER_MS);
    }
    view.addEventListener("resize", onResize);
  };
};
