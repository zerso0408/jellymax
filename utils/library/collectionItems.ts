import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import type { BaseItemDtoQueryResult } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { COLLECTION_IDS_PER_REQUEST } from "@/constants/Filters";
import type { DetailFilters } from "@/utils/library/detailFilters";
import {
  keepLocalMatches,
  type TitleSource,
} from "@/utils/library/localFilters";

/**
 * A collection's titles under filters, all in one page and in the order
 * `list` asks for.
 *
 * Asked for a collection's titles, the server goes through its links by hand
 * and passes over most filters without a word: 4K listed all 35 titles of one
 * (Jellyfin 12.0, 2026-12-18). Asked about titles by id it filters them like
 * any library's. So the collection is listed as it is, the filters go out with
 * its ids, and what both name is kept.
 */
export const fetchFilteredCollection = async (
  source: TitleSource,
  list: LibraryApiGetItemsRequest,
  filter: Partial<LibraryApiGetItemsRequest>,
  details: DetailFilters = {},
): Promise<BaseItemDtoQueryResult> => {
  const { api } = source;
  const all = await getLibraryApi(api).getItems({
    ...list,
    startIndex: undefined,
    limit: undefined,
  });
  const items = all.data.Items ?? [];
  const ids = items.flatMap(({ Id }) => (Id ? [Id] : []));
  const groups = Array.from(
    { length: Math.ceil(ids.length / COLLECTION_IDS_PER_REQUEST) },
    (_, index) =>
      ids.slice(
        index * COLLECTION_IDS_PER_REQUEST,
        (index + 1) * COLLECTION_IDS_PER_REQUEST,
      ),
  );
  const answers = await Promise.all(
    groups.map((group) =>
      getLibraryApi(api).getItems({
        includeItemTypes: list.includeItemTypes,
        ...filter,
        userId: list.userId,
        ids: group,
        recursive: true,
        enableImages: false,
        enableUserData: false,
        enableTotalRecordCount: false,
      }),
    ),
  );
  const matching = new Set(
    answers.flatMap(({ data }) => (data.Items ?? []).map(({ Id }) => Id)),
  );
  const kept = await keepLocalMatches(
    source,
    items.filter(({ Id }) => matching.has(Id)),
    details,
  );
  return { Items: kept, TotalRecordCount: kept.length, StartIndex: 0 };
};
