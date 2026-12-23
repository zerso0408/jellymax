# useSegments redraws every open page

**Date**: 2026-12-23
**Category**: navigation, performance
**Key files**: `utils/currentTab.ts`, `components/CurrentTabNote.tsx`, `components/cards/useItemCardBehavior.tsx`

`useSegments` and `usePathname` read the route from a context, so their component
renders on every navigation anywhere in the app. Every tab and every page under
an open one stays mounted, so all of them pay for it.

Three such reads made a tab switch stand still for 220 to 350 ms in the finished
web build (550 to 760 ms in dev), with about 40,000 components drawn:

- each card row read the tab's name for its press handler. The name changes with the
  tab, so every memoized poster of every open page got a new handler and drew again;
- an unused `useSegments` in the root layout ran every provider again;
- `JellyfinProvider` followed the route for its redirect, and its context value is
  new on each render.

A handler asks `currentTab()` when it runs. A component that has to follow the
route does nothing else and renders nothing (`CurrentTabNote`, `ProtectedRoute`,
`TabsIndexGate`).

To find the next one: install a `__REACT_DEVTOOLS_GLOBAL_HOOK__` before the app
loads and walk the fibers in `onCommitFiberRoot`; a fiber with the `PerformedWork`
flag (1) rendered, and one whose parent did not is where it started. It works in a
production export (`expo export --no-minify` for readable names).
