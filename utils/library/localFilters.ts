import type { Api } from "@jellyfin/sdk";
import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import type {
  BaseItemDto,
  BaseItemDtoQueryResult,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import type { QueryClient } from "@tanstack/react-query";
import type { RawAxiosRequestConfig } from "axios";
import sampleSize from "lodash/sampleSize";
import {
  COLLECTION_IDS_PER_REQUEST,
  HDR_LOOKUP_PAGE_SIZE,
  HDR_LOOKUP_PARALLEL,
  HDR_LOOKUP_STALE_MS,
  RESOLUTION_MIN_WIDTH,
  SUGGESTION_BATCH_SIZE,
} from "@/constants/Filters";
import type { DetailFilters } from "@/utils/library/detailFilters";

/*
 * Running time and HDR, which no Jellyfin filters by (checked against 12.0,
 * 2026-12-18). The list is asked for whole under all other filters, slim, the
 * app keeps the titles that match, and only the ones on screen are loaded.
 */

const TICKS_PER_MINUTE = 600_000_000;

export interface TitleSource {
  api: Api;
  queryClient: QueryClient;
  userId?: string;
}

export interface TitleList {
  request: LibraryApiGetItemsRequest;
  details: DetailFilters;
  /** The request's second argument, such as the language filters. */
  options?: RawAxiosRequestConfig;
}

export const hasLocalFilters = (details: DetailFilters): boolean =>
  !!details.runtime?.length || !!details.dynamicRange?.length;

const matchesRuntime = (
  step: string | undefined,
  ticks: number | null | undefined,
): boolean => {
  if (!step) return true;
  if (!ticks) return false;
  const [bound, minutes] = step.split(":");
  const limit = Number(minutes) * TICKS_PER_MINUTE;
  return bound === "over" ? ticks > limit : ticks <= limit;
};

const matchesRange = (
  wanted: string | undefined,
  range: string | undefined,
): boolean => {
  if (!wanted) return true;
  if (!range) return false;
  if (wanted === "dv") return range.startsWith("DOVI");
  if (wanted === "hdr10plus") return range.includes("HDR10Plus");
  return true;
};

/** The HDR films of the user's libraries, each with its kind of HDR. */
const lookUpHdrMovies = async (
  api: Api,
  userId?: string,
): Promise<Record<string, string>> => {
  const fetchPage = async (page: number) => {
    const { data } = await getLibraryApi(api).getItems({
      userId,
      includeItemTypes: ["Movie"],
      recursive: true,
      collapseBoxSetItems: false,
      // No film in SD is HDR, and their streams need not be sent.
      minWidth: RESOLUTION_MIN_WIDTH.hd720,
      fields: ["MediaStreams"],
      sortBy: ["SortName"],
      enableImages: false,
      enableUserData: false,
      enableTotalRecordCount: page === 0,
      startIndex: page * HDR_LOOKUP_PAGE_SIZE,
      limit: HDR_LOOKUP_PAGE_SIZE,
    });
    return data;
  };
  const first = await fetchPage(0);
  const total = Math.ceil((first.TotalRecordCount ?? 0) / HDR_LOOKUP_PAGE_SIZE);
  const answers = [first];
  let next = 1;
  const worker = async () => {
    while (next < total) answers.push(await fetchPage(next++));
  };
  await Promise.all(Array.from({ length: HDR_LOOKUP_PARALLEL }, worker));

  const ranges: Record<string, string> = {};
  for (const { Items } of answers) {
    for (const { Id, MediaStreams } of Items ?? []) {
      const video = MediaStreams?.find(({ Type }) => Type === "Video");
      if (Id && video?.VideoRange === "HDR" && video.VideoRangeType) {
        ranges[Id] = video.VideoRangeType;
      }
    }
  }
  return ranges;
};

const hdrMoviesKey = (userId?: string) => ["hdr-movies", userId];

/** Whether the HDR films are known, or the first pick has to wait for them. */
export const knowsHdrMovies = (queryClient: QueryClient, userId?: string) =>
  queryClient.getQueryData(hdrMoviesKey(userId)) !== undefined;

/** Answers with the list it has, and renews an old one behind it. */
const hdrMovies = ({ api, queryClient, userId }: TitleSource) =>
  queryClient.ensureQueryData({
    queryKey: hdrMoviesKey(userId),
    queryFn: () => lookUpHdrMovies(api, userId),
    staleTime: HDR_LOOKUP_STALE_MS,
    revalidateIfStale: true,
  });

/** The titles among these that pass the filters the server does not know. */
export const keepLocalMatches = async (
  source: TitleSource,
  items: BaseItemDto[],
  details: DetailFilters,
): Promise<BaseItemDto[]> => {
  const range = details.dynamicRange?.[0];
  const ranges = range ? await hdrMovies(source) : {};
  return items.filter(
    ({ Id, RunTimeTicks }) =>
      matchesRuntime(details.runtime?.[0], RunTimeTicks) &&
      matchesRange(range, Id ? ranges[Id] : undefined),
  );
};

const idsOf = (items: BaseItemDto[]) =>
  items.flatMap(({ Id }) => (Id ? [Id] : []));

/** These titles, in this order, with what the request asks for on each. */
const fetchByIds = async (
  { api, userId }: TitleSource,
  ids: string[],
  request: LibraryApiGetItemsRequest,
): Promise<BaseItemDto[]> => {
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
        userId,
        ids: group,
        fields: request.fields,
        enableImageTypes: request.enableImageTypes,
        imageTypeLimit: request.imageTypeLimit,
        collapseBoxSetItems: false,
        enableTotalRecordCount: false,
      }),
    ),
  );
  const byId = new Map(
    answers.flatMap(({ data }) =>
      (data.Items ?? []).map((item) => [item.Id, item] as const),
    ),
  );
  return ids.flatMap((id) => byId.get(id) ?? []);
};

/** The ids of everything a list names, in its order, whatever its length. */
const matchingIds = (
  source: TitleSource,
  { request, details, options }: TitleList,
): Promise<string[]> => {
  const { startIndex, limit: _limit, fields: _fields, ...list } = request;
  return source.queryClient.fetchQuery({
    queryKey: ["matching-titles", source.userId, list, details, options],
    queryFn: async () => {
      const { data } = await getLibraryApi(source.api).getItems(
        {
          ...list,
          // A collection in a film's place has no running time of its own.
          collapseBoxSetItems: false,
          enableImages: false,
          enableUserData: false,
          enableTotalRecordCount: false,
        },
        options,
      );
      return idsOf(await keepLocalMatches(source, data.Items ?? [], details));
    },
    // The first page asks anew, the ones after it go on in the same list.
    staleTime: startIndex ? Number.POSITIVE_INFINITY : 0,
  });
};

/** A page of a list of titles, under every filter. */
export const fetchTitles = async (
  source: TitleSource,
  list: TitleList,
  signal?: AbortSignal,
): Promise<BaseItemDtoQueryResult> => {
  const { request, details, options } = list;
  if (!hasLocalFilters(details)) {
    const { data } = await getLibraryApi(source.api).getItems(request, {
      ...options,
      signal,
    });
    return data;
  }
  const ids = await matchingIds(source, list);
  const start = request.startIndex ?? 0;
  const page = ids.slice(
    start,
    request.limit ? start + request.limit : undefined,
  );
  return {
    Items: await fetchByIds(source, page, request),
    TotalRecordCount: ids.length,
    StartIndex: start,
  };
};

const SUGGESTION_FIELDS: LibraryApiGetItemsRequest["fields"] = [
  "Overview",
  "Genres",
  "RemoteTrailers",
  "LocalTrailerCount",
];

/** A few of these titles at random, with what a suggestion shows. */
export const sampleTitles = (
  source: TitleSource,
  ids: string[],
): Promise<BaseItemDto[]> =>
  fetchByIds(source, sampleSize(ids, SUGGESTION_BATCH_SIZE), {
    fields: SUGGESTION_FIELDS,
  });

/** A few titles of a list at random, under every filter. */
export const fetchSuggestions = async (
  source: TitleSource,
  list: TitleList,
): Promise<BaseItemDto[]> => {
  if (hasLocalFilters(list.details)) {
    return sampleTitles(source, await matchingIds(source, list));
  }
  const { Items } = await fetchTitles(source, {
    ...list,
    request: {
      ...list.request,
      sortBy: ["Random"],
      sortOrder: undefined,
      recursive: true,
      collapseBoxSetItems: false,
      fields: SUGGESTION_FIELDS,
      startIndex: undefined,
      limit: SUGGESTION_BATCH_SIZE,
      enableTotalRecordCount: false,
    },
  });
  return Items ?? [];
};
