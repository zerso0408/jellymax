import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { TV_ALPHABET_RAIL_DELAY_MS } from "@/constants/LibraryOverview";
import { stubReactNative } from "@/test-utils/reactNative";
import { TVAlphabetRail } from "./TVAlphabetRail";

stubReactNative({ isTV: true });

jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const renderRail = async (active: string | null = null) => {
  const onSelect = jest.fn();
  await render(
    <TVAlphabetRail active={active} onSelect={onSelect} height={900} />,
  );
  return onSelect;
};

test("shows every letter, the non-letters first", async () => {
  await renderRail();
  expect(screen.getByLabelText("#")).toBeTruthy();
  expect(screen.getByLabelText("A")).toBeTruthy();
  expect(screen.getByLabelText("Z")).toBeTruthy();
});

// Swiping down the rail crosses letters; each jump is a new request.
test("follows the letter the focus rests on, not the ones it crosses", async () => {
  const onSelect = await renderRail();
  await fireEvent(screen.getByLabelText("A"), "focus");
  await fireEvent(screen.getByLabelText("A"), "blur");
  await fireEvent(screen.getByLabelText("B"), "focus");
  await fireEvent(screen.getByLabelText("B"), "blur");
  await fireEvent(screen.getByLabelText("C"), "focus");
  await act(async () => jest.advanceTimersByTime(TV_ALPHABET_RAIL_DELAY_MS));
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect).toHaveBeenCalledWith("C");
});

test("goes to a selected letter at once", async () => {
  const onSelect = await renderRail();
  await fireEvent.press(screen.getByLabelText("M"));
  expect(onSelect).toHaveBeenCalledWith("M");
});

test("does not jump again to the letter the grid already starts at", async () => {
  const onSelect = await renderRail("M");
  await fireEvent(screen.getByLabelText("M"), "focus");
  await act(async () => jest.advanceTimersByTime(TV_ALPHABET_RAIL_DELAY_MS));
  expect(onSelect).not.toHaveBeenCalled();
});

test("leaving the rail before the focus rests jumps nowhere", async () => {
  const onSelect = await renderRail();
  await fireEvent(screen.getByLabelText("K"), "focus");
  await fireEvent(screen.getByLabelText("K"), "blur");
  await act(async () => jest.advanceTimersByTime(TV_ALPHABET_RAIL_DELAY_MS));
  expect(onSelect).not.toHaveBeenCalled();
});

// The tile is out of the accessibility tree: the rail's letters carry the names.
const HIDDEN = { includeHiddenElements: true };

// The rail's letters are small; the one under the focus shows large beside it.
test("shows the focused letter large beside the rail until the focus leaves", async () => {
  await renderRail();
  expect(screen.queryByTestId("alphabet-rail-preview", HIDDEN)).toBeNull();
  await fireEvent(screen.getByLabelText("K"), "focus");
  expect(screen.getByTestId("alphabet-rail-preview", HIDDEN)).toHaveTextContent(
    "K",
  );
  await fireEvent(screen.getByLabelText("K"), "blur");
  await fireEvent(screen.getByLabelText("L"), "focus");
  expect(screen.getByTestId("alphabet-rail-preview", HIDDEN)).toHaveTextContent(
    "L",
  );
  await fireEvent(screen.getByLabelText("L"), "blur");
  // The rail lets go of the letter, then the tile fades out.
  await act(async () => jest.advanceTimersByTime(1000));
  await act(async () => jest.advanceTimersByTime(1000));
  expect(screen.queryByTestId("alphabet-rail-preview", HIDDEN)).toBeNull();
});
