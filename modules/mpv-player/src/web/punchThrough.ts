/** The attribute the player screen's root carries (`direct-player.tsx`). */
export const PLAYER_SCREEN_TEST_ID = "player-screen";

/**
 * Clears the page above the video in the desktop app. libmpv draws into the
 * window under the WebView, so the page must be see-through where the video
 * is: every element from the video's box up to the document loses its
 * background, and above the player screen whatever else is on the page (the
 * screens under it, the tab bar) is hidden. The player's controls are inside
 * the screen and stay. Gives back a function that puts it all back.
 */
export const punchThrough = (element: HTMLElement): (() => void) => {
  const undo: (() => void)[] = [];
  const clear = (node: HTMLElement) => {
    const { backgroundColor, backgroundImage } = node.style;
    node.style.backgroundColor = "transparent";
    node.style.backgroundImage = "none";
    undo.push(() => {
      node.style.backgroundColor = backgroundColor;
      node.style.backgroundImage = backgroundImage;
    });
  };
  const hide = (node: HTMLElement) => {
    const { visibility } = node.style;
    node.style.visibility = "hidden";
    undo.push(() => {
      node.style.visibility = visibility;
    });
  };

  const body = element.ownerDocument.body;
  let aboveScreen = false;
  let node = element.parentElement;
  while (node && node !== body) {
    clear(node);
    if (node.dataset.testid === PLAYER_SCREEN_TEST_ID) aboveScreen = true;
    const parent: HTMLElement | null = node.parentElement;
    // Body's other children are the menus and dialogs, shown over the player.
    if (aboveScreen && parent && parent !== body) {
      for (const sibling of Array.from(parent.children)) {
        if (sibling !== node) hide(sibling as HTMLElement);
      }
    }
    node = parent;
  }
  clear(body);
  clear(element.ownerDocument.documentElement);
  return () => {
    for (const step of undo.reverse()) step();
  };
};
