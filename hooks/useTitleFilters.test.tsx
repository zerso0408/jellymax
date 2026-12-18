import type { BaseItemKind } from "@jellyfin/sdk/lib/generated-client/models";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { makeApi } from "@/test-utils/jellyfinApi";
import { createPerfWrapper } from "@/test-utils/queryWrapper";
import {
  SortByOption,
  SortOrderOption,
  sortOptionsFor,
} from "@/utils/atoms/filters";
import { useTitleFilters } from "./useTitleFilters";

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/hooks/useServerVersion", () => ({
  useServerVersion: () => "12.0.0",
}));

const KINDS: BaseItemKind[] = ["Movie", "Series"];
const OFFERS = ["kind", "genres", "years", "filterBy"] as const;
const SORTS = sortOptionsFor(undefined);

const renderFilters = async () => {
  const api = makeApi();
  api.mock
    .onGet(/\/Items\/Filters/)
    .reply(200, { Genres: ["Drama"], Years: [], Tags: ["noir"] });
  api.mock.onGet(/\/Studios\?/).reply(200, { Items: [{ Name: "Pixar" }] });
  const { Wrapper } = createPerfWrapper((store) => {
    store.set(apiAtom, api);
    store.set(userAtom, { Id: "viewer" });
  });
  const { result } = await renderHook(
    () =>
      useTitleFilters({
        id: "list",
        parentId: "library",
        kinds: KINDS,
        offers: OFFERS,
        sortOptions: SORTS,
        defaultSortBy: SortByOption.SortName,
      }),
    { wrapper: Wrapper },
  );
  const entry = (key: string) =>
    result.current.entries.find((candidate) => candidate.key === key)!;
  await waitFor(() => expect(entry("studios")).toBeTruthy());
  await waitFor(() => expect(entry("genres")).toBeTruthy());
  return { result, entry };
};

// Years came back empty and tags were not asked for: neither is drawn.
test("offers only the filters that have choices, the watched state last", async () => {
  const { result } = await renderFilters();

  expect(result.current.entries.map(({ key }) => key)).toEqual([
    "kind",
    "genres",
    "resolution",
    "dynamicRange",
    "runtime",
    "decades",
    "minRating",
    "seriesStatus",
    "features",
    "studios",
    "filterBy",
  ]);
  expect(result.current.hasFilters).toBe(false);
  expect(result.current.isTouched).toBe(false);
});

test("a pick goes into the request and makes another list of it", async () => {
  const { result, entry } = await renderFilters();
  const before = result.current.key;

  await act(async () => entry("resolution").set(["4k"]));
  await act(async () => entry("kind").set(["Movie"]));

  expect(result.current.request).toMatchObject({
    is4K: true,
    includeItemTypes: ["Movie"],
  });
  expect(result.current.key).not.toBe(before);
  expect(result.current.hasFilters).toBe(true);
});

// The TV's sheet stays open across picks with the setters it was opened with.
test("two picks with setters of the same render both hold", async () => {
  const { result, entry } = await renderFilters();
  const [resolution, genres] = [entry("resolution"), entry("genres")];

  await act(async () => resolution.set(["4k"]));
  await act(async () => genres.set(["Drama"]));

  expect(result.current.request).toMatchObject({
    is4K: true,
    genres: ["Drama"],
  });
});

test("a sort is no filter, and a reset takes back both", async () => {
  const { result, entry } = await renderFilters();
  const opened = result.current.key;

  await act(async () =>
    result.current.sort.setSortOrder([SortOrderOption.Descending]),
  );
  expect(result.current.hasFilters).toBe(false);
  expect(result.current.isTouched).toBe(true);

  await act(async () => entry("resolution").set(["4k"]));
  await act(async () => result.current.reset());
  expect(result.current.key).toBe(opened);
  expect(result.current.isTouched).toBe(false);
});
