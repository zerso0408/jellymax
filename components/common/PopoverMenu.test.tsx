import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { POPOVER_MENU_HIGHLIGHT } from "@/constants/PopoverMenu";
import {
  closePopoverMenu,
  openPopoverMenu,
  PopoverMenuHost,
  type PopoverMenuSpec,
} from "./PopoverMenu";

const anchor = { x: 10, y: 10, width: 0, height: 0 };

const spec = (overrides: Partial<PopoverMenuSpec> = {}): PopoverMenuSpec => ({
  anchor,
  sections: [
    {
      title: "Quality",
      items: [
        { label: "Auto", selected: true, onPress: jest.fn() },
        { label: "Max", selected: false, onPress: jest.fn() },
      ],
    },
  ],
  ...overrides,
});

afterEach(async () => {
  await act(() => closePopoverMenu());
});

describe("PopoverMenuHost", () => {
  it("shows the open menu's sections and rows, the choice marked", async () => {
    await render(<PopoverMenuHost />);
    await act(() => openPopoverMenu(spec({ title: "Media options" })));

    expect(screen.getByText("Media options")).toBeOnTheScreen();
    expect(screen.getByText("Quality")).toBeOnTheScreen();
    const rows = screen.getAllByRole("menuitem");
    expect(rows).toHaveLength(2);
    expect(rows[0].props.accessibilityState).toMatchObject({ checked: true });
    expect(rows[1].props.accessibilityState).toMatchObject({ checked: false });
  });

  it("closes on a choice and runs it, without counting it a dismissal", async () => {
    const onDismiss = jest.fn();
    const menu = spec({ onDismiss });
    await render(<PopoverMenuHost />);
    await act(() => openPopoverMenu(menu));

    await fireEvent.press(screen.getByText("Max"));

    expect(menu.sections[0].items[1].onPress).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.queryByText("Max")).not.toBeOnTheScreen();
  });

  it("reports a click beside it as a dismissal", async () => {
    const onDismiss = jest.fn();
    await render(<PopoverMenuHost />);
    await act(() => openPopoverMenu(spec({ onDismiss })));

    await fireEvent.press(screen.getByLabelText("common.close"));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeOnTheScreen();
  });

  // An action sheet waits for its callback: a menu replaced unanswered must
  // still answer it, or its caller waits for ever.
  it("dismisses the open menu when another opens", async () => {
    const onDismiss = jest.fn();
    await render(<PopoverMenuHost />);
    await act(() => openPopoverMenu(spec({ onDismiss })));
    await act(() =>
      openPopoverMenu(
        spec({
          sections: [{ items: [{ label: "Other", onPress: jest.fn() }] }],
        }),
      ),
    );

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Other")).toBeOnTheScreen();
  });

  // The accent is white: a row lit in it had a white label on white.
  it("keeps the row under the mouse readable", async () => {
    await render(<PopoverMenuHost />);
    await act(() => openPopoverMenu(spec()));

    const row = () => screen.getAllByRole("menuitem")[1];
    await fireEvent(row(), "hoverIn");

    expect(row()).toHaveStyle({ backgroundColor: POPOVER_MENU_HIGHLIGHT });
    expect(screen.getByText("Max")).toHaveStyle({ color: "white" });
  });

  it("does not run a disabled row", async () => {
    const onPress = jest.fn();
    await render(<PopoverMenuHost />);
    await act(() =>
      openPopoverMenu(
        spec({
          sections: [{ items: [{ label: "Gone", disabled: true, onPress }] }],
        }),
      ),
    );

    await fireEvent.press(screen.getByText("Gone"));
    expect(onPress).not.toHaveBeenCalled();
  });
});
