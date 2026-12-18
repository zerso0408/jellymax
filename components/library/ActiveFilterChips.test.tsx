import { fireEvent, render, screen } from "@testing-library/react-native";
import { ActiveFilterChips } from "./ActiveFilterChips";

const mockShowModal = jest.fn();
jest.mock("@/providers/GlobalModalProvider", () => ({
  useGlobalModal: () => ({ showModal: mockShowModal, hideModal: jest.fn() }),
}));

describe("ActiveFilterChips", () => {
  test("a chip per value takes it out, the reset takes all", async () => {
    const remove = jest.fn();
    const onResetAll = jest.fn();
    await render(
      <ActiveFilterChips
        filters={[
          { key: "genre:Comedy", label: "Comedy", remove },
          { key: "year:2024", label: "2024", remove: jest.fn() },
        ]}
        onResetAll={onResetAll}
      />,
    );
    await fireEvent.press(screen.getByTestId("active-filter-genre:Comedy"));
    expect(remove).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("active-filters-reset"));
    expect(onResetAll).toHaveBeenCalled();
  });

  test("nothing while no filter is set", async () => {
    await render(<ActiveFilterChips filters={[]} onResetAll={jest.fn()} />);
    expect(screen.queryByTestId("active-filters-reset")).toBeNull();
  });

  test("keeps new picks, and only where they can be kept", async () => {
    const filters = [{ key: "year:2024", label: "2024", remove: jest.fn() }];
    const saved = {
      saved: [],
      active: undefined,
      canSave: true,
      suggestedName: "2024",
      toggle: jest.fn(),
      save: jest.fn(),
      rename: jest.fn(),
      remove: jest.fn(),
    };
    const { rerender } = await render(
      <ActiveFilterChips
        filters={filters}
        onResetAll={jest.fn()}
        saved={saved}
      />,
    );
    await fireEvent.press(screen.getByLabelText("library.saved.save"));
    expect(mockShowModal).toHaveBeenCalled();

    await rerender(
      <ActiveFilterChips filters={filters} onResetAll={jest.fn()} />,
    );
    expect(screen.queryByTestId("saved-filter-action")).toBeNull();
  });
});
