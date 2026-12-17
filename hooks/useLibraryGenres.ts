import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { fetchLibraryGenres } from "@/utils/library/libraryOverview";

/** The genres of a library's titles, for its overview's Genres row. */
export const useLibraryGenres = (library: BaseItemDto) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: ["library-overview", library.Id, "genres", user?.Id],
    queryFn: () =>
      fetchLibraryGenres({ api: api!, userId: user!.Id!, library }),
    enabled: !!api && !!user?.Id && !!library.Id,
    // Genres change with the library's content, rarely.
    staleTime: 5 * 60 * 1000,
  });
};
