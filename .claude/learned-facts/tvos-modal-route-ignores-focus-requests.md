# A tvOS Modal Route Ignores Focus Requests

**Date**: 2026-12-18
**Category**: tv
**Key files**: `components/library/TVLibrarySheet.tsx`,
`node_modules/react-native/React/Fabric/Mounting/ComponentViews/View/RCTViewComponentView.mm`

## Detail

`hasTVPreferredFocus` and `requestTVFocus()` both end in `focusSelf`, which climbs the
superviews to a `RCTSurfaceHostingProxyRootView`. A screen presented as a modal
(`transparentModal`) is not under it, so `focusSelf` gives up without an error (read in
the code; the effect was seen on the Apple TV simulator). tvOS then focuses the first card
it can reach.

What works is leaving it one choice: `focusable={false}` on every card but the right one
until that one reports `onFocus`, with a timeout behind it. The card has to be in view, so
a list keeps its `initialScrollIndex`.

## Symptom pattern

A sheet opens on its first card instead of the picked one, or after its content swaps no
card has the focus ring and the next press starts from a card scrolled out of sight.
