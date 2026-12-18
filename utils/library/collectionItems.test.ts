import { QueryClient } from "@tanstack/react-query";
import { COLLECTION_IDS_PER_REQUEST } from "@/constants/Filters";
import { makeApi } from "@/test-utils/jellyfinApi";
import { fetchFilteredCollection } from "./collectionItems";

const sourceOf = (api: ReturnType<typeof makeApi>) => ({
  api,
  queryClient: new QueryClient(),
  userId: "viewer",
});

const params = (url?: string) => new URL(url!).searchParams;

// A server as Jellyfin 12 is: filters by id, ignores them under a collection.
const collectionServer = (total: number, matching: string[]) => {
  const api = makeApi();
  const all = Array.from({ length: total }, (_, index) => ({
    Id: `item-${index + 1}`,
  }));
  api.mock.onGet(/\/Items\?/).reply(({ url }) => {
    const ids = params(url).getAll("ids").join(",").split(",").filter(Boolean);
    return [
      200,
      {
        Items: ids.length
          ? // In an order of its own, as the server answers ids.
            all
              .filter(({ Id }) => ids.includes(Id) && matching.includes(Id))
              .reverse()
          : all,
      },
    ];
  });
  return api;
};

// "4K" listed all 35 titles of a collection (Jellyfin 12.0, 2026-12-18).
test("keeps what the filter names, in the collection's order", async () => {
  const api = collectionServer(5, ["item-2", "item-4"]);

  const result = await fetchFilteredCollection(
    sourceOf(api),
    { userId: "viewer", parentId: "collection", startIndex: 0, limit: 2 },
    { is4K: true },
  );

  expect(result.Items?.map(({ Id }) => Id)).toEqual(["item-2", "item-4"]);
  expect(result.TotalRecordCount).toBe(2);
  const [list, filtered] = api.mock.history.get.map(({ url }) => params(url));
  // Every title is asked for, not the page the list was on.
  expect(list.get("limit")).toBeNull();
  expect(list.get("is4K")).toBeNull();
  expect(filtered.get("is4K")).toBe("true");
  expect(filtered.get("parentId")).toBeNull();
});

test("names a long collection's titles in several requests", async () => {
  const last = `item-${COLLECTION_IDS_PER_REQUEST + 1}`;
  const api = collectionServer(COLLECTION_IDS_PER_REQUEST + 1, [
    "item-1",
    last,
  ]);

  const result = await fetchFilteredCollection(
    sourceOf(api),
    { parentId: "collection" },
    { is4K: true },
  );

  expect(result.Items?.map(({ Id }) => Id)).toEqual(["item-1", last]);
  expect(api.mock.history.get).toHaveLength(3);
});

// Asked with no ids at all, the server would answer with the whole library.
test("asks nothing more of an empty collection", async () => {
  const api = collectionServer(0, []);

  const result = await fetchFilteredCollection(
    sourceOf(api),
    { parentId: "collection" },
    { is4K: true },
  );

  expect(result.Items).toEqual([]);
  expect(api.mock.history.get).toHaveLength(1);
});
