# Native Tabs Inset a Page's First Child Scroll View

**Date**: 2026-12-18
**Category**: tv
**Key files**: `components/tv/TVPageScrollView.tsx`

## Detail

On tvOS the native tabs inset the scroll view they find by following first children, by
the tab bar's height, even with `contentInsetAdjustmentBehavior='never'`. A page that
already pads itself with `getTVContentTop` gets the bar's height twice. An empty view in
front of the scroll view (`TVPageScrollView`, `collapsable={false}`) keeps it out of reach.

## Symptom pattern

A hole as tall as the tab bar over a TV page, whatever the inset props say.
