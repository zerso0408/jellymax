# Jellyfin Has No Filter for Running Time or HDR

**Date**: 2026-12-18
**Category**: state-and-data
**Key files**: `utils/library/localFilters.ts`, `constants/Filters.ts`

## Detail

`GET /Items` takes no running time and no HDR parameter (checked against 12.0). A list with
one of these filters is fetched whole and slim, under every other filter, matched in the app,
and only the titles of the page on screen are loaded in full, by id.

The running time comes with every item. HDR does not: it is only in the `MediaStreams` of
each film, which the server takes long to send. 5,508 films took 17 s in pages of 1000 one
after the other, 8 to 10 s in pages of 500, four at a time, with `minWidth` 1200 leaving SD
out. The answer, ids only, is persisted under `["hdr-movies", userId]` and renewed behind the
list once it is six hours old.

A series has no file of its own, so the HDR filter lists films only.

## Symptom pattern

Looking for the server parameter that is missing, or a first HDR pick that takes seconds.
