# On web, showing or hiding a tab remounted every page

**Date**: 2026-12-23
**Category**: navigation
**Key files**: `patches/expo-router@58.1.1.patch`, `app/_layout.tsx`, `components/SettingsSync.tsx`

expo-router's `NativeBottomTabsNavigator` keys the whole tab view by the names of the
visible tabs, since a native bar cannot change its tabs in place. The web view can, but
got the same key: putting favorites in the bar threw every open page away and loaded it
again (about 1.1 s blocked and 59 requests per switch). The patch gives web a fixed key.

The rest of the delay was the root layout following all of the settings: `useSettings()`
in a provider, or in a hook as common as `useHaptic`, draws the app again for every
setting changed. Read the one setting through `selectAtom(effectiveSettingsAtom, ...)`.
