import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { renderHook } from "@testing-library/react-native";
import { PixelRatio } from "react-native";
import { useCardGrid } from "./useCardGrid";

const mockWindow = { width: 430, height: 932, scale: 3, fontScale: 1 };

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));
jest.mock("@/providers/JellyfinProvider", () => {
  const { atom } = jest.requireActual("jotai");
  const { makeApi } = jest.requireActual("@/test-utils/jellyfinApi");
  // The cards build their image URLs from the api; nothing is requested.
  return { apiAtom: atom(makeApi()) };
});
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: () => {} }),
}));
// Navigation and the long-press sheet are not what is under test.
jest.mock("@/components/common/TouchableItemRouter", () => ({
  getItemNavigation: () => "",
  itemRouter: () => "",
}));
jest.mock("@/components/common/ItemActionSheetHost", () => ({
  ItemActionSheetHost: () => null,
}));
jest.mock("./Card", () => ({ Card: () => null }));

const MOVIE: BaseItemDto = {
  Id: "movie-1",
  Type: "Movie",
  Name: "Example Movie",
  ImageTags: { Primary: "poster-tag" },
  BackdropImageTags: [],
};

/** Where each card of a row starts within its column. */
const offsetsOf = async (columns: number) => {
  const { result } = await renderHook(() =>
    useCardGrid({ items: [MOVIE], columns, width: 1200 }),
  );
  const item = result.current.data[0];
  return Array.from({ length: columns }, (_, index) => {
    const { style } = result.current.renderItem({ item, index }).props;
    expect(style.paddingLeft).toBeUndefined();
    return style.left as number;
  });
};

const fillWidthOf = async (columns: number, width?: number) => {
  const { result } = await renderHook(() =>
    useCardGrid({ items: [MOVIE], columns, width }),
  );
  return new URL(result.current.data[0].imageUrl ?? "").searchParams.get(
    "fillWidth",
  );
};

afterEach(() => {
  jest.restoreAllMocks();
});

// Issue #2166: a grid sizes its cards by the column count, but the artwork was
// requested for the narrower row card whatever the grid drew.
describe("useCardGrid artwork size", () => {
  test("requests artwork for the width of its columns", async () => {
    jest.spyOn(PixelRatio, "get").mockReturnValue(3);

    // 430 points less the insets and the gutter, over two columns: 194 points.
    expect(await fillWidthOf(2)).toBe("600");
    // Over three: 126 points.
    expect(await fillWidthOf(3)).toBe("400");
  });

  // Beside the web's library sidebar the cards were sized for the whole window
  // and overlapped.
  test("fits its cards into a pane narrower than the window", async () => {
    jest.spyOn(PixelRatio, "get").mockReturnValue(3);

    const inWindow = Number(await fillWidthOf(2));
    expect(Number(await fillWidthOf(2, 230))).toBeLessThan(inWindow);
  });
});

// In a wide browser window single gaps were twice as wide as the others: the
// offset went into a padding, which cannot be negative.
test("keeps even gutters past the sixth column", async () => {
  const offsets = await offsetsOf(8);
  const steps = offsets.slice(1).map((offset, i) => offset - offsets[i]);
  for (const step of steps) expect(step).toBeCloseTo(steps[0]);
  expect(offsets[0]).toBe(16);
  expect(offsets[7]).toBeLessThan(0);
});
