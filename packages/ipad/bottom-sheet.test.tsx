// What the switch passes on, told apart from the dialogs by identity.
const mockSheets = {
  BottomSheetModal: "sheet-modal",
  BottomSheetModalProvider: "sheet-provider",
  BottomSheetBackdrop: "sheet-backdrop",
  BottomSheetView: "sheet-view",
  BottomSheetScrollView: "sheet-scroll-view",
  BottomSheetFlatList: "sheet-flat-list",
  BottomSheetTextInput: "sheet-text-input",
};
jest.mock("@gorhom/bottom-sheet", () => mockSheets);

type Exports = Record<string, unknown>;

/** The switch and the dialogs, loaded on an iPad or not. */
const load = (isPad: boolean) => {
  let loaded = { sheets: {} as Exports, dialogs: {} as Exports };
  // A module registry of its own, so the switch chooses again; Platform is
  // that registry's.
  jest.isolateModules(() => {
    const { Platform } = require("react-native");
    Object.defineProperty(Platform, "isPad", {
      value: isPad,
      configurable: true,
    });
    loaded = {
      sheets: require("./bottom-sheet"),
      dialogs: require("../web/bottom-sheet"),
    };
  });
  return loaded;
};

test("an iPad opens every sheet as a window in the middle", () => {
  const { sheets, dialogs } = load(true);
  for (const name of Object.keys(mockSheets)) {
    expect(sheets[name]).toBe(dialogs[name]);
  }
});

test("an iPhone keeps the sheets from the bottom edge", () => {
  const { sheets } = load(false);
  expect(sheets).toEqual(mockSheets);
});

test("the switch passes on all the web stand-in covers", () => {
  // webStandIns.test.ts holds the stand-in to what the app imports.
  const { dialogs } = load(false);
  const covered = Object.keys(dialogs).filter((name) =>
    name.startsWith("BottomSheet"),
  );
  expect(Object.keys(mockSheets).sort()).toEqual(covered.sort());
});
