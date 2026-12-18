import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { QueryClient } from "@tanstack/react-query";
import { HDR_LOOKUP_PAGE_SIZE } from "@/constants/Filters";
import { makeApi } from "@/test-utils/jellyfinApi";
import { fetchSuggestions, fetchTitles, knowsHdrMovies } from "./localFilters";

const TICKS_PER_MINUTE = 600_000_000;
const film = (
  Id: string,
  minutes: number | null,
  hdr?: string,
): BaseItemDto => ({
  Id,
  Type: "Movie",
  RunTimeTicks: minutes === null ? null : minutes * TICKS_PER_MINUTE,
  MediaStreams: [
    {
      Type: "Video",
      VideoRange: hdr ? "HDR" : "SDR",
      VideoRangeType: (hdr ?? "SDR") as never,
    },
  ],
});

const serverWith = (films: BaseItemDto[]) => {
  const api = makeApi();
  api.mock.onGet(/\/Items\?/).reply(({ url }) => {
    const params = new URL(url!).searchParams;
    const ids = params.getAll("ids").join(",").split(",").filter(Boolean);
    const start = Number(params.get("startIndex") ?? 0);
    const limit = Number(params.get("limit") ?? films.length);
    return [
      200,
      {
        Items: ids.length
          ? // In an order of its own, as the server answers ids.
            films.filter(({ Id }) => ids.includes(Id!)).reverse()
          : films.slice(start, start + limit),
        TotalRecordCount: films.length,
      },
    ];
  });
  return api;
};
type Server = ReturnType<typeof serverWith>;

const sourceOf = (api: Server) => ({
  api,
  queryClient: new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  }),
  userId: "viewer",
});
const asked = (api: Server) =>
  api.mock.history.get.map(({ url }) => new URL(url!).searchParams);
const idsOf = (items: BaseItemDto[] | null | undefined) =>
  items?.map(({ Id }) => Id);

test("leaves a list without these filters to the server", async () => {
  const api = serverWith([film("a", 80), film("b", 100)]);

  const page = await fetchTitles(sourceOf(api), {
    request: { startIndex: 0, limit: 1 },
    details: { resolution: ["4k"] },
  });

  expect(idsOf(page.Items)).toEqual(["a"]);
  expect(api.mock.history.get).toHaveLength(1);
});

// "under" takes the number itself in, "over" starts above it, and a title
// whose time nobody knows is neither.
test.each([
  ["under:90", ["short", "edge"]],
  ["over:90", ["long"]],
])("keeps the running times of %s", async (step, expected) => {
  const api = serverWith([
    film("short", 80),
    film("edge", 90),
    film("long", 91),
    film("unknown", null),
  ]);

  const page = await fetchTitles(sourceOf(api), {
    request: {},
    details: { runtime: [step] },
  });

  // In the list's order, not the one the server answers ids in.
  expect(idsOf(page.Items)).toEqual(expected);
  expect(page.TotalRecordCount).toBe(expected.length);
});

test("pages through one list, and counts all of it", async () => {
  const api = serverWith([film("a", 80), film("b", 200), film("c", 85)]);
  const source = sourceOf(api);
  const list = (startIndex: number) => ({
    request: { startIndex, limit: 1 },
    details: { runtime: ["under:90"] },
  });

  const first = await fetchTitles(source, list(0));
  const second = await fetchTitles(source, list(1));

  expect(idsOf(first.Items)).toEqual(["a"]);
  expect(idsOf(second.Items)).toEqual(["c"]);
  expect(second.TotalRecordCount).toBe(2);
  // The whole list once, and the titles on screen for each page.
  expect(asked(api).filter((query) => !query.has("ids"))).toHaveLength(1);
});

describe("HDR", () => {
  const films = [
    film("sdr", 100),
    film("hdr10", 100, "HDR10"),
    film("dolby", 100, "DOVIWithHDR10"),
    film("plus", 100, "HDR10Plus"),
    film("both", 100, "DOVIWithHDR10Plus"),
  ];

  test.each([
    ["hdr", ["hdr10", "dolby", "plus", "both"]],
    ["dv", ["dolby", "both"]],
    ["hdr10plus", ["plus", "both"]],
  ])("%s keeps the films of that kind", async (kind, expected) => {
    const page = await fetchTitles(sourceOf(serverWith(films)), {
      request: {},
      details: { dynamicRange: [kind] },
    });
    expect(idsOf(page.Items)).toEqual(expected);
  });

  test("looks through every page, and only once", async () => {
    const api = serverWith([
      ...Array.from({ length: HDR_LOOKUP_PAGE_SIZE * 2 }, (_, index) =>
        film(`sdr-${index}`, 100),
      ),
      film("last", 100, "HDR10"),
    ]);
    const source = sourceOf(api);
    expect(knowsHdrMovies(source.queryClient, "viewer")).toBe(false);

    const list = { request: {}, details: { dynamicRange: ["hdr"] } };
    expect(idsOf((await fetchTitles(source, list)).Items)).toEqual(["last"]);
    await fetchTitles(source, list);

    const lookups = asked(api).filter((query) => query.has("minWidth"));
    expect(lookups.map((query) => query.get("startIndex"))).toEqual([
      "0",
      String(HDR_LOOKUP_PAGE_SIZE),
      String(HDR_LOOKUP_PAGE_SIZE * 2),
    ]);
    expect(knowsHdrMovies(source.queryClient, "viewer")).toBe(true);
  });
});

describe("fetchSuggestions", () => {
  test("lets the server pick at random, under the list's filters", async () => {
    const api = serverWith([film("a", 80)]);
    await fetchSuggestions(sourceOf(api), {
      request: { genres: ["Drama"], sortBy: ["SortName"], startIndex: 40 },
      details: {},
    });

    const [query] = asked(api);
    expect(query.get("sortBy")).toBe("Random");
    expect(query.get("genres")).toBe("Drama");
    expect(query.has("startIndex")).toBe(false);
  });

  test("picks out of what the app's own filters keep", async () => {
    const api = serverWith([film("long", 200), film("short", 80)]);
    const titles = await fetchSuggestions(sourceOf(api), {
      request: {},
      details: { runtime: ["under:90"] },
    });
    expect(idsOf(titles)).toEqual(["short"]);
  });

  // Asked with no ids at all, the server would answer with the whole library.
  test("asks for no titles when none is left", async () => {
    const api = serverWith([film("long", 200)]);
    const titles = await fetchSuggestions(sourceOf(api), {
      request: {},
      details: { runtime: ["under:90"] },
    });
    expect(titles).toEqual([]);
    expect(api.mock.history.get).toHaveLength(1);
  });
});
