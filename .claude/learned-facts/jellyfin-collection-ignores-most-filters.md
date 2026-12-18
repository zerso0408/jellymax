# Jellyfin Ignores Most Filters Under a Collection

**Date**: 2026-12-18
**Category**: state-and-data
**Key files**: `utils/library/collectionItems.ts`, `utils/library/titleFilterChoices.ts`

## Detail

`GET /Items` with a collection or a playlist as its `parentId` goes through the linked
titles in memory and drops the filters that path does not know, without an error: `is4K`
listed all 35 titles of a collection (12.0). The same filter with `ids` works, so
`fetchFilteredCollection` lists the collection and asks again by id.

`GET /Items/Filters` has two holes of the same kind on 12.0: without a `parentId` it answers
four empty lists, and for a collection too. The first is asked per library and joined, the
second read off the titles.

## Symptom pattern

A filter on a collection changes nothing, or a list offers no genres and years.
