# An aspect-[10/15] Class Can Be Missing From The Browser Build

**Date**: 2026-12-23
**Category**: ui
**Key files**: `components/seerr/discover/MyRequestsSlide.tsx`, `constants/Values.ts`

## Detail

A box shaped by `aspect-[10/15]` alone had no height in the browser: the
class was not among the rules NativeWind made, with no error, and its pictures
(100% of nothing) never showed. The same source built with it on one commit
and without it on the next, both from a cleared Metro cache, with the class
still in the same files. Why is not known. A release build had dropped it
from an image before (the poster of the Seerr page).

Give a ratio as a style: `style={{ aspectRatio: POSTER_ASPECT_RATIO }}`.

## Symptom pattern

A row of posters shows its titles right under the heading, with no gap where
the pictures belong.
