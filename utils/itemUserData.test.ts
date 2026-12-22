import { QueryClient } from "@tanstack/react-query";
import { patchCachedUserData } from "./itemUserData";

test("changes every copy of the item and leaves its cast alone", () => {
  const client = new QueryClient();
  const people = [{ Id: "person-1", Name: "Elijah Wood" }];
  client.setQueryData(["item", "film", ["Overview"]], {
    Id: "film",
    UserData: { Key: "k", Played: true },
  });
  client.setQueryData(["item", "film", "people"], people);
  client.setQueryData(["item", "gone", []], null);
  client.setQueryData(["item", "other", []], { Id: "other" });

  patchCachedUserData(client, "film", { IsFavorite: true });
  patchCachedUserData(client, "gone", { IsFavorite: true });

  expect(client.getQueryData(["item", "film", ["Overview"]])).toEqual({
    Id: "film",
    UserData: { Key: "k", Played: true, IsFavorite: true },
  });
  // The cast went from the page at every press of the heart or the check.
  expect(client.getQueryData(["item", "film", "people"])).toBe(people);
  expect(client.getQueryData(["item", "gone", []])).toBeNull();
  expect(client.getQueryData(["item", "other", []])).toEqual({ Id: "other" });
  client.clear();
});
