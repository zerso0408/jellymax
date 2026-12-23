# Hidden pages measure themselves again on the web

**Date**: 2026-12-23
**Category**: navigation, web, performance
**Key files**: `utils/webStyles.ts`, `packages/web/NativeLinearGradient.tsx`

In the browser and the desktop app the router hides a tab that is not open, and the
page under an open one, with `display: none`. Everything in it then has the size
zero, `onLayout` fires, and each FlashList measures and draws again; coming back it
all happens once more. Going back from a film ran at 45 to 67 frames a second on a
240 Hz screen, and 220 without it.

`utils/webStyles.ts` keeps such a page laid out, `visibility: hidden` and
`content-visibility: hidden`: nothing is painted, and the browser skips its layout
while it is hidden, a resized window included.

- An element of a hidden page has a box there. Code that looks for what is on
  screen has to ask `checkVisibility({ visibilityProperty: true })`.
- The rules match the router's class names and inline style; `webStyles.test.ts`
  holds the names.
- A view that keeps its own size in state draws twice per layout. expo-linear-gradient
  did so on every poster, hence the stand-in that needs no size.
