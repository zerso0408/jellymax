import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getArtistApi, getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import {
  MUSIC_SEARCH_DEBOUNCE_MS,
  MUSIC_SEARCH_LIMIT,
} from "@/constants/Music";
import { apiAtom, userAtom } from "@/utils/atoms/api";

export interface MusicSearchResults {
  artists: BaseItemDto[];
  albums: BaseItemDto[];
  tracks: BaseItemDto[];
}

/**
 * The artists, albums and songs of a music library that match a search. The
 * server is asked once typing pauses, not at every letter; an empty search
 * asks nothing.
 */
export const useMusicSearch = (
  libraryId: string | undefined,
  search: string,
) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(
      () => setTerm(search.trim()),
      MUSIC_SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [search]);

  const query = useQuery({
    queryKey: ["music-search", libraryId, user?.Id, term],
    enabled: !!api && !!user?.Id && !!libraryId && term.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<MusicSearchResults> => {
      const items = (types: ("MusicAlbum" | "Audio")[]) =>
        getLibraryApi(api!).getItems({
          userId: user!.Id!,
          parentId: libraryId,
          recursive: true,
          searchTerm: term,
          includeItemTypes: types,
          limit: MUSIC_SEARCH_LIMIT,
          fields: ["PrimaryImageAspectRatio", "SortName"],
          imageTypeLimit: 1,
          enableImageTypes: ["Primary"],
          enableTotalRecordCount: false,
        });
      const [artists, albums, tracks] = await Promise.all([
        getArtistApi(api!).getArtists({
          userId: user!.Id!,
          parentId: libraryId,
          searchTerm: term,
          limit: MUSIC_SEARCH_LIMIT,
          fields: ["PrimaryImageAspectRatio"],
          enableTotalRecordCount: false,
        }),
        items(["MusicAlbum"]),
        items(["Audio"]),
      ]);
      return {
        artists: artists.data.Items ?? [],
        albums: albums.data.Items ?? [],
        tracks: tracks.data.Items ?? [],
      };
    },
  });

  return {
    ...query,
    /** Whether a search is in use, typed or still waiting for the pause. */
    active: search.trim().length > 0,
    /** The results belong to an older search while the new one is asked. */
    pending: search.trim() !== term || query.isFetching,
  };
};
