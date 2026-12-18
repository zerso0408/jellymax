# tvOS Closes a Presented Screen on Menu, and JavaScript Never Hears It

**Date**: 2026-12-18
**Category**: tv-platform
**Key files**: `app/(auth)/tv-library-sheet-modal.tsx`, `app/(auth)/tv-suggestion-modal.tsx`

## Detail

On Apple TV a route presented as a modal is dismissed by the system when Menu is pressed.
`useTVBackPress` inside it is not called, so a sheet that swaps its content in place cannot
step back one level: the whole sheet goes. Each level has to be a route of its own, which is
why a filter group opens `tv-library-sheet-modal` again with `group=<key>`. Android TV does
send the press, and there the sheet swaps in place.

The other half: `useAppRouter().push` does nothing while the page it belongs to is not
focused. A callback of the page below, called from the modal before `router.back()` has
finished, opens nothing and logs nothing. `tv-suggestion-modal` keeps the pick and calls it
once it has unmounted.

## Symptom pattern

Back in a TV sheet closes all of it on Apple TV but not on Android TV, or a button in a TV
modal closes it and the page it should open never comes.
