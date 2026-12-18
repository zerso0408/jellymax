import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";

type CollectionType = BaseItemDto["CollectionType"];

// Only one kind of item per library, when the library names one: the
// underlying directory sometimes holds other kinds, and they must not show.
export const ITEM_TYPE_BY_COLLECTION: Partial<
  Record<NonNullable<CollectionType>, BaseItemKind>
> = {
  movies: "Movie",
  tvshows: "Series",
  boxsets: "BoxSet",
  homevideos: "Video",
  musicvideos: "MusicVideo",
  playlists: "Playlist",
};

/**
 * The item kind named by a typed library. Jellyfin's ratings endpoint accepts
 * only an inclusion filter, so it also uses this mapping.
 */
export const getLibraryItemTypes = (
  collectionType: CollectionType | null | undefined,
): BaseItemKind[] | undefined => {
  const itemType = collectionType
    ? ITEM_TYPE_BY_COLLECTION[collectionType]
    : undefined;
  return itemType ? [itemType] : undefined;
};
