import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { TV_SHEET_FOCUS_WAIT_MS } from "@/constants/TVSheet";
import { pressTVBack } from "@/test-utils/tvBackPress";
import type {
  TVLibrarySheetGroup,
  TVLibrarySheetState,
} from "@/utils/atoms/tvLibrarySheet";
import { TVLibrarySheet } from "./TVLibrarySheet";

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);

jest.mock("@/constants/TVTypography", () => ({
  useScaledTVTypography: () => ({ callout: 18 }),
}));

const group = (
  overrides: Partial<TVLibrarySheetGroup> & { key: string },
): TVLibrarySheetGroup => ({
  label: overrides.key,
  summary: "All",
  options: [
    // The first one is the pick: the list opens scrolled to the pick, and a
    // test renderer has no layout to draw what lies before it.
    { label: "One", value: "one", selected: true },
    { label: "Two", value: "two", selected: false },
  ],
  onSelect: jest.fn(),
  ...overrides,
});

const renderSheet = async (
  sheet: NonNullable<TVLibrarySheetState>,
  placement: "bottom" | "right" = "bottom",
) => {
  const onClose = jest.fn();
  await render(
    <TVLibrarySheet sheet={sheet} placement={placement} onClose={onClose} />,
  );
  return { onClose };
};

describe.each(["bottom", "right"] as const)(
  "TVLibrarySheet at the %s",
  (placement) => {
    test("lists its groups with what each is set to", async () => {
      await renderSheet(
        {
          title: "Filters",
          groups: [
            group({ key: "Genres", summary: "Drama" }),
            group({ key: "Years" }),
          ],
        },
        placement,
      );

      expect(screen.getByText("Genres")).toBeTruthy();
      expect(screen.getByText("Drama")).toBeTruthy();
      expect(screen.getByText("Years")).toBeTruthy();
      // The options stay out of sight until a group is opened.
      expect(screen.queryByText("One")).toBeNull();
    });

    // A filter is a set being built: the options stay up for the next pick.
    test("a pick in a multi group applies and stays", async () => {
      const genres = group({ key: "Genres", multi: true });
      const { onClose } = await renderSheet(
        { title: "Filters", groups: [genres, group({ key: "Years" })] },
        placement,
      );

      await fireEvent.press(screen.getByText("Genres"));
      await fireEvent.press(screen.getByText("One"));

      expect(genres.onSelect).toHaveBeenCalledWith("one");
      expect(screen.getByText("Two")).toBeTruthy();
      expect(onClose).not.toHaveBeenCalled();
    });

    test("a pick in a single group goes back to the groups", async () => {
      const order = group({ key: "Order" });
      const { onClose } = await renderSheet(
        { title: "Sort", groups: [order, group({ key: "Field" })] },
        placement,
      );

      await fireEvent.press(screen.getByText("Order"));
      await fireEvent.press(screen.getByText("One"));

      expect(order.onSelect).toHaveBeenCalledWith("one");
      expect(screen.getByText("Field")).toBeTruthy();
      expect(screen.queryByText("One")).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
    });

    // The letter jump: one group, so its options are the sheet.
    test("a sheet with one group opens on its options and closes on a pick", async () => {
      const letters = group({ key: "Letters", compact: true });
      const { onClose } = await renderSheet(
        { title: "Jump to letter", groups: [letters] },
        placement,
      );

      await fireEvent.press(screen.getByText("One"));

      expect(letters.onSelect).toHaveBeenCalledWith("one");
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("back leaves an open group first, then the sheet", async () => {
      const { onClose } = await renderSheet(
        {
          title: "Filters",
          groups: [group({ key: "Genres" }), group({ key: "Years" })],
        },
        placement,
      );
      await fireEvent.press(screen.getByText("Genres"));

      const { act } = require("@testing-library/react-native");
      await act(async () => {
        expect(pressTVBack()).toBe(true);
      });
      expect(screen.getByText("Years")).toBeTruthy();
      expect(onClose).not.toHaveBeenCalled();

      await act(async () => {
        pressTVBack();
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("offers a reset only when there is something to reset", async () => {
      const onReset = jest.fn();
      const groups = [group({ key: "Genres" }), group({ key: "Years" })];
      const view = await render(
        <TVLibrarySheet
          sheet={{ title: "Filters", groups }}
          placement={placement}
          onClose={() => {}}
        />,
      );
      expect(screen.queryByText("library.filters.reset")).toBeNull();

      await view.rerender(
        <TVLibrarySheet
          sheet={{ title: "Filters", groups, onReset }}
          placement={placement}
          onClose={() => {}}
        />,
      );
      await fireEvent.press(screen.getByText("library.filters.reset"));

      expect(onReset).toHaveBeenCalledTimes(1);
    });
  },
);

const cards = () =>
  screen.container.queryAll((node) => node.props.accessible === true);

// On Apple TV a card in a modal route cannot ask for the focus, and the system
// takes the first one it can reach. After a pick that was a card scrolled out
// of sight (seen with eight filters, 2026-12-18).
test("only the card the focus belongs on can take it until it has it", async () => {
  const focusable = () =>
    cards().filter((card) => card.props.focusable !== false);
  await renderSheet({
    title: "Filters",
    groups: [group({ key: "Genres" }), group({ key: "Resolution" })],
  });
  expect(focusable()).toHaveLength(1);

  await fireEvent(screen.getByText("Genres"), "focus");
  expect(focusable()).toHaveLength(2);

  // Into a group and back by a pick: the same wait, on the group's own card.
  await fireEvent.press(screen.getByText("Resolution"));
  await fireEvent.press(screen.getByText("One"));
  expect(focusable()).toHaveLength(1);
  expect(within(focusable()[0]).getByText("Resolution")).toBeTruthy();
});

test("lets go of the other cards when the focus never reports", async () => {
  jest.useFakeTimers();
  await renderSheet({
    title: "Filters",
    groups: [group({ key: "Genres" }), group({ key: "Resolution" })],
  });
  await act(async () => jest.advanceTimersByTime(TV_SHEET_FOCUS_WAIT_MS));

  for (const card of cards()) expect(card.props.focusable).not.toBe(false);
  jest.useRealTimers();
});

// Apple TV closes a presented screen on Back by itself, so a group there is a
// route of its own on top of the sheet.
describe("a group as a route of its own", () => {
  const groups = () => [group({ key: "Genres" }), group({ key: "Years" })];

  test("a press opens it there, and the sheet keeps its groups", async () => {
    const onOpenGroup = jest.fn();
    await render(
      <TVLibrarySheet
        sheet={{ title: "Filters", groups: groups() }}
        placement='bottom'
        onClose={jest.fn()}
        onOpenGroup={onOpenGroup}
      />,
    );
    await fireEvent.press(screen.getByText("Years"));
    expect(onOpenGroup).toHaveBeenCalledWith("Years");
    expect(screen.queryByText("One")).toBeNull();
  });

  test("shows that group alone, and a single pick closes it", async () => {
    const onClose = jest.fn();
    const [genres, years] = groups();
    await render(
      <TVLibrarySheet
        sheet={{ title: "Filters", groups: [genres, years] }}
        placement='bottom'
        onClose={onClose}
        group='Years'
      />,
    );
    expect(screen.queryByText("Genres")).toBeNull();
    await fireEvent.press(screen.getByText("One"));
    expect(years.onSelect).toHaveBeenCalledWith("one");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
