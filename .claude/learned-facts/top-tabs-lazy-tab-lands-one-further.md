# A lazy top tab's first press lands on the tab after it

**Date**: 2026-12-21
**Category**: navigation
**Key files**: `app/(auth)/(tabs)/(libraries)/music/[libraryId]/_layout.tsx`, `app/(auth)/(tabs)/(libraries)/audiobooks/[libraryId]/_layout.tsx`, `app/(auth)/(tabs)/(home,libraries,search,more,tv-favorites,tv-watchlists)/livetv/_layout.tsx`, `topTabs.test.ts`

## Detail

`expo-router/js-top-tabs` (Expo Router 58) keeps a tab that never opened out of the
navigation state and renders it as a placeholder route, keyed by its name
(`appendMissingPlaceholderTabRoutes`). With `lazy: true` no tab but the first is ever
preloaded, so all the others start as placeholders.

The first press on one swaps the placeholder for a real route with a new key, and the
pager lands a page further: in the music library Albums opened Artists, in an audiobook
library Books opened Authors. A second press, or any press after the tab was visited,
works, which makes it look random.

Every layout with top tabs sets `lazy: false`, so every tab is preloaded and none is a
placeholder; `topTabs.test.ts` fails on a layout that goes back to `lazy: true`. The cost is
each tab's first query running when the layout opens.
