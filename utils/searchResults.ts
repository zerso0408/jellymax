import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";

/** The kinds of result the chips above the results narrow to. */
export type SearchResultFilter =
  | "all"
  | "movies"
  | "series"
  | "episodes"
  | "people"
  | "music";

export type SearchResultGroups = {
  movies?: BaseItemDto[];
  series?: BaseItemDto[];
  episodes?: BaseItemDto[];
  collections?: BaseItemDto[];
  actors?: BaseItemDto[];
  studios?: BaseItemDto[];
  artists?: BaseItemDto[];
  albums?: BaseItemDto[];
  songs?: BaseItemDto[];
  playlists?: BaseItemDto[];
};

type Section = keyof SearchResultGroups;

/** Which sections each chip shows; "all" shows every one. */
const SECTIONS_OF: Record<Exclude<SearchResultFilter, "all">, Section[]> = {
  movies: ["movies"],
  series: ["series"],
  episodes: ["episodes"],
  people: ["actors"],
  music: ["artists", "albums", "songs", "playlists"],
};

export const SEARCH_RESULT_FILTERS: SearchResultFilter[] = [
  "all",
  "movies",
  "series",
  "episodes",
  "people",
  "music",
];

/** Whether a section is on screen under the chip picked. */
export const showsSection = (
  filter: SearchResultFilter,
  section: Section,
): boolean => filter === "all" || SECTIONS_OF[filter].includes(section);

/**
 * The chips worth offering: "all", and each kind the search found something
 * of. One kind alone is no choice, so then only "all" is left, and the row
 * is not drawn.
 */
export const availableFilters = (
  groups: SearchResultGroups,
): SearchResultFilter[] => {
  const kinds = SEARCH_RESULT_FILTERS.filter(
    (filter) =>
      filter !== "all" &&
      SECTIONS_OF[filter].some((section) => (groups[section]?.length ?? 0) > 0),
  );
  return kinds.length > 1 ? ["all", ...kinds] : ["all"];
};

const normalize = (value: string | null | undefined) =>
  (value ?? "").trim().toLocaleLowerCase();

/**
 * The one result shown large above the rows: a film, series, person or
 * collection whose name is what was typed, else one whose name starts with
 * it, else the first film or series found. Episodes and music stay in their
 * rows.
 */
export const topHit = (
  query: string,
  groups: SearchResultGroups,
): BaseItemDto | undefined => {
  const wanted = normalize(query);
  if (!wanted) return undefined;
  const candidates = [
    ...(groups.movies ?? []),
    ...(groups.series ?? []),
    ...(groups.actors ?? []),
    ...(groups.collections ?? []),
  ];
  return (
    candidates.find((item) => normalize(item.Name) === wanted) ??
    candidates.find((item) => normalize(item.Name).startsWith(wanted)) ??
    groups.movies?.[0] ??
    groups.series?.[0]
  );
};

/**
 * The recent searches with `query` put first: once, whatever its case, and
 * no more than `limit` of them.
 */
export const withRecentSearch = (
  recent: string[],
  query: string,
  limit: number,
): string[] => {
  const trimmed = query.trim();
  if (!trimmed) return recent;
  const key = normalize(trimmed);
  return [trimmed, ...recent.filter((entry) => normalize(entry) !== key)].slice(
    0,
    limit,
  );
};

/** The kinds a top hit can be, as the line under its name names them. */
const TOP_HIT_KIND_KEYS: Partial<
  Record<NonNullable<BaseItemDto["Type"]>, string>
> = {
  Movie: "search.kind.movie",
  Series: "search.kind.series",
  Person: "search.kind.person",
  BoxSet: "search.kind.collection",
};

/** The line under a top hit's name: its kind and year, phone and TV alike. */
export const topHitDetail = (
  item: BaseItemDto,
  t: (key: string) => string,
): string => {
  const kindKey = item.Type ? TOP_HIT_KIND_KEYS[item.Type] : undefined;
  return [kindKey ? t(kindKey) : null, item.ProductionYear]
    .filter(Boolean)
    .join(" · ");
};
