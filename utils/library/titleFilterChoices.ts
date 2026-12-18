import type { Api } from "@jellyfin/sdk";
import type {
  BaseItemDto,
  BaseItemKind,
  QueryFiltersLegacy,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  getFilterApi,
  getLibraryApi,
  getUserViewApi,
} from "@jellyfin/sdk/lib/utils/api";
import { FILTER_CHOICES_ITEM_LIMIT } from "@/constants/Filters";

// Views that hold no movie, series or video of their own.
const OTHER_VIEWS = new Set<BaseItemDto["CollectionType"]>([
  "music",
  "books",
  "photos",
  "livetv",
  "boxsets",
  "playlists",
]);

const union = <T>(lists: (T[] | null | undefined)[]): T[] => [
  ...new Set(lists.flatMap((list) => list ?? [])),
];

/**
 * The same, read off the titles themselves. A collection only links to its
 * titles, and the server's filter lists look for titles inside it.
 */
const choicesOfItems = async (
  api: Api,
  {
    userId,
    parentId,
    kinds,
  }: { userId?: string; parentId: string; kinds: BaseItemKind[] },
): Promise<Required<QueryFiltersLegacy>> => {
  const response = await getLibraryApi(api).getItems({
    userId,
    parentId,
    includeItemTypes: kinds,
    fields: ["Genres", "Tags"],
    limit: FILTER_CHOICES_ITEM_LIMIT,
    enableImages: false,
    enableUserData: false,
    enableTotalRecordCount: false,
  });
  const items = response.data.Items ?? [];
  return {
    Genres: union(items.map(({ Genres }) => Genres)).sort(),
    Years: union(
      items.map(({ ProductionYear }) =>
        ProductionYear ? [ProductionYear] : [],
      ),
    ).sort((a, b) => b - a),
    Tags: union(items.map(({ Tags }) => Tags)).sort(),
    OfficialRatings: union(
      items.map(({ OfficialRating }) =>
        OfficialRating ? [OfficialRating] : [],
      ),
    ).sort(),
  };
};

/**
 * The genres, years, tags and official ratings the titles of these kinds
 * carry, in one library or collection, or in all of the user's libraries.
 *
 * All of them are asked one by one: asked without a parent, Jellyfin 12.0
 * answers with four empty lists (seen on 12.0, 2026-12-18).
 */
export const fetchTitleFilterChoices = async (
  api: Api,
  {
    userId,
    parentId,
    kinds,
  }: { userId?: string; parentId?: string; kinds: BaseItemKind[] },
): Promise<Required<QueryFiltersLegacy>> => {
  let parents = parentId ? [parentId] : [];
  if (!parentId) {
    const views = await getUserViewApi(api).getUserViews({ userId });
    parents = (views.data.Items ?? []).flatMap((view) =>
      view.Id && !OTHER_VIEWS.has(view.CollectionType) ? [view.Id] : [],
    );
  }
  const answers = await Promise.all(
    parents.map(async (parent) => {
      const response = await getFilterApi(api).getQueryFiltersLegacy({
        userId,
        parentId: parent,
        includeItemTypes: kinds,
      });
      return response.data;
    }),
  );
  const choices = {
    Genres: union(answers.map(({ Genres }) => Genres)).sort(),
    Years: union(answers.map(({ Years }) => Years)).sort((a, b) => b - a),
    Tags: union(answers.map(({ Tags }) => Tags)).sort(),
    OfficialRatings: union(
      answers.map(({ OfficialRatings }) => OfficialRatings),
    ).sort(),
  };
  if (!parentId || Object.values(choices).some((list) => list.length > 0)) {
    return choices;
  }
  return choicesOfItems(api, { userId, parentId, kinds });
};
