import { act, renderHook } from "@testing-library/react-native";
import type { FilterPicks, SavedFilter } from "@/utils/library/savedFilters";
import { useSavedFilters } from "./useSavedFilters";
import { useTVSavedFilterSheet } from "./useTVSavedFilterSheet";

const mockUpdateSettings = jest.fn();
let mockSaved: SavedFilter[] = [];
// Writes are what this spec looks at, and the shared double drops them.
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { savedFilters: mockSaved },
    updateSettings: mockUpdateSettings,
  }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "new-id" }));

const DRAMA = { id: "1", name: "Drama", picks: { genres: ["Drama"] } };
const apply = jest.fn();

beforeEach(() => {
  mockSaved = [DRAMA];
  jest.clearAllMocks();
});

const renderSaved = async (picks: FilterPicks, labels: string[] = []) =>
  (
    await renderHook(() => {
      const saved = useSavedFilters({
        offered: ["genres", "years"],
        picks,
        labels,
        apply,
      });
      return { saved, tv: useTVSavedFilterSheet(saved) };
    })
  ).result.current;

test("keeps new picks beside the others, named after them", async () => {
  const { saved } = await renderSaved({ years: ["2024"], genres: [] }, [
    "A",
    "B",
    "C",
    "D",
  ]);
  expect(saved.canSave).toBe(true);
  expect(saved.suggestedName).toBe("A · B · C");

  await act(async () => saved.save("Mine"));
  expect(mockUpdateSettings).toHaveBeenCalledWith({
    savedFilters: [
      DRAMA,
      { id: "new-id", name: "Mine", picks: { years: ["2024"] } },
    ],
  });
});

test("the one on screen is known, and a second tap takes it off", async () => {
  const { saved } = await renderSaved({ genres: ["Drama"] });
  expect(saved.active).toEqual(DRAMA);
  expect(saved.canSave).toBe(false);

  saved.toggle(DRAMA);
  expect(apply).toHaveBeenLastCalledWith({});
});

test("a tap on another one sets its picks", async () => {
  const { saved } = await renderSaved({});
  expect(saved.canSave).toBe(false);
  saved.toggle(DRAMA);
  expect(apply).toHaveBeenLastCalledWith({ genres: ["Drama"] });
});

test("renames and deletes by id", async () => {
  mockSaved = [DRAMA, { ...DRAMA, id: "2", name: "Other" }];
  const { saved } = await renderSaved({});
  saved.rename("1", "Dramas");
  expect(mockUpdateSettings).toHaveBeenLastCalledWith({
    savedFilters: [{ ...DRAMA, name: "Dramas" }, mockSaved[1]],
  });
  saved.remove("1");
  expect(mockUpdateSettings).toHaveBeenLastCalledWith({
    savedFilters: [mockSaved[1]],
  });
});

// Saving swaps the one for the other: with two keys the card was replaced, and
// tvOS dropped the focus somewhere else in the row.
test("on the TV saving and deleting are the same card", async () => {
  const save = (await renderSaved({ years: ["2024"] })).tv.actions;
  const forget = (await renderSaved({ genres: ["Drama"] })).tv.actions;
  expect(save).toHaveLength(1);
  expect(save[0].label).toBe("library.saved.save");
  expect(forget[0].label).toBe("library.saved.delete");
  expect(forget[0].key).toBe(save[0].key);
});
