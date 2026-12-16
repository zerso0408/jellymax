import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  SortByOption,
  type SortOption,
  SortOrderOption,
} from "@/utils/atoms/filters";
import { LibraryResultsBar } from "./LibraryResultsBar";

const mockShowModal = jest.fn();
jest.mock("@/providers/GlobalModalProvider", () => ({
  useGlobalModal: () => ({ showModal: mockShowModal, hideModal: jest.fn() }),
}));
jest.mock("@/components/filters/FilterSheetContent", () => ({
  FilterSheetContent: () => null,
}));

const OPTIONS: SortOption[] = [
  { key: SortByOption.SortName, value: "Name" },
  { key: SortByOption.DateCreated, value: "Date added" },
];

const sortWith = (order: SortOrderOption) => ({
  options: OPTIONS,
  sortBy: [SortByOption.DateCreated],
  setSortBy: jest.fn(),
  sortOrder: [order],
  setSortOrder: jest.fn(),
});

describe("LibraryResultsBar", () => {
  test("names the count and the sort", async () => {
    await render(
      <LibraryResultsBar
        count={1234}
        sort={sortWith(SortOrderOption.Ascending)}
      />,
    );
    expect(screen.getByTestId("library-item-count")).toHaveTextContent(
      "library.item_count",
    );
    expect(screen.getByText("Date added")).toBeTruthy();
  });

  test("the arrow turns the order round", async () => {
    const sort = sortWith(SortOrderOption.Ascending);
    await render(<LibraryResultsBar count={3} sort={sort} />);
    fireEvent.press(screen.getByTestId("library-sort-order"));
    expect(sort.setSortOrder).toHaveBeenCalledWith([
      SortOrderOption.Descending,
    ]);
  });

  test("the sort's name opens the list of sorts", async () => {
    await render(
      <LibraryResultsBar sort={sortWith(SortOrderOption.Descending)} />,
    );
    fireEvent.press(screen.getByTestId("library-sort"));
    expect(mockShowModal).toHaveBeenCalled();
  });

  test("nothing without a count or a sort", async () => {
    await render(<LibraryResultsBar count={null} />);
    expect(screen.queryByTestId("library-item-count")).toBeNull();
  });
});
