import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  isValidRating,
  isValidYear,
  metadataChanges,
  metadataForm,
  metadataUpdate,
} from "./itemMetadata";

const ITEM: BaseItemDto = {
  Id: "1",
  Name: "Heat",
  ProductionYear: 1995,
  CommunityRating: 7.9,
  Genres: ["Crime", "Drama"],
  LockData: true,
};
const form = metadataForm(ITEM);

test("sends only what the user changed", () => {
  expect(metadataChanges(form, form)).toEqual({});
  expect(
    metadataChanges(form, {
      ...form,
      communityRating: "8,3",
      genres: "Crime, , Thriller ",
      year: "",
    }),
  ).toEqual({
    CommunityRating: 8.3,
    Genres: ["Crime", "Thriller"],
    ProductionYear: null,
  });
});

test("accepts a four-digit year and a rating up to ten, or none", () => {
  expect(["", "1995"].every(isValidYear)).toBe(true);
  expect(["95", "19x5"].some(isValidYear)).toBe(false);
  expect(["", "0", "7,5", "10"].every(isValidRating)).toBe(true);
  expect(["11", "-1", "good"].some(isValidRating)).toBe(false);
});

// The server clears what is missing from the body.
test("sends the rest of the item back as it is, without its people", () => {
  expect(
    metadataUpdate({ ...ITEM, People: [{ Name: "Al" }] }, { Name: "Heat 2" }),
  ).toEqual({ ...ITEM, Name: "Heat 2" });
});

test("refuses an item without its lock, which the server would take off", () => {
  expect(() => metadataUpdate({ Name: "Heat" }, {})).toThrow();
});
