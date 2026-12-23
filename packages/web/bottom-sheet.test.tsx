import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createRef, useRef } from "react";
import { Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSheetOpenState } from "@/hooks/useSheetOpenState";
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
} from "./bottom-sheet";

// The real one: the dialog hands its content insets through the context.
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("../../node_modules/react-native-safe-area-context"),
);

type Handle = { present: () => void; dismiss: () => void; close: () => void };

test("opens on present, and reports how it was closed once", async () => {
  const ref = createRef<Handle>();
  const onDismiss = jest.fn();
  // GlobalModal answers a closed sheet with another dismiss().
  const onChange = jest.fn((index: number) => {
    if (index === -1) ref.current?.dismiss();
  });
  await render(
    <BottomSheetModal
      ref={ref as never}
      onChange={onChange}
      onDismiss={onDismiss}
    >
      <BottomSheetView>
        <Text>content</Text>
      </BottomSheetView>
    </BottomSheetModal>,
  );
  expect(screen.queryByText("content")).toBeNull();

  await act(() => ref.current?.present());
  expect(screen.getByText("content")).toBeTruthy();
  expect(onChange).toHaveBeenLastCalledWith(0, 0, 0);

  await fireEvent.press(screen.getByLabelText("common.close"));
  expect(screen.queryByText("content")).toBeNull();
  expect(onChange.mock.calls.map(([index]) => index)).toEqual([0, -1]);
  expect(onDismiss).toHaveBeenCalledTimes(1);

  await act(() => ref.current?.close());
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test("follows a screen's open state, again after a click beside it", async () => {
  const Sheet = ({ open }: { open: boolean }) => {
    const ref = useRef(null);
    const dismissed = useSheetOpenState(ref, open);
    return (
      <BottomSheetModal ref={ref} onDismiss={dismissed}>
        <Text>content</Text>
      </BottomSheetModal>
    );
  };
  await render(<Sheet open />);
  await fireEvent.press(screen.getByLabelText("common.close"));
  expect(screen.queryByText("content")).toBeNull();

  await screen.rerender(<Sheet open={false} />);
  await screen.rerender(<Sheet open />);
  expect(screen.getByText("content")).toBeTruthy();

  await screen.rerender(<Sheet open={false} />);
  expect(screen.queryByText("content")).toBeNull();
});

// The settings hand their spare width to the page as an inset, which squeezed
// a sheet opened there to a strip.
test("keeps the insets of the page around it out", async () => {
  const Content = () => <Text testID='right'>{useSafeAreaInsets().right}</Text>;
  const ref = createRef<Handle>();
  await render(
    <SafeAreaInsetsContext.Provider
      value={{ top: 0, right: 380, bottom: 0, left: 0 }}
    >
      <BottomSheetModal ref={ref as never}>
        <Content />
      </BottomSheetModal>
    </SafeAreaInsetsContext.Provider>,
  );
  await act(() => ref.current?.present());
  expect(screen.getByTestId("right")).toHaveTextContent("0");
});

test("pads the content for a dialog, whatever the page's insets", async () => {
  await render(
    <>
      <BottomSheetView
        testID='view'
        style={{ paddingLeft: 16, paddingRight: 380, paddingBottom: 0 }}
      />
      <BottomSheetScrollView
        testID='list'
        contentContainerStyle={{
          paddingLeft: 16,
          paddingRight: 380,
          paddingBottom: 0,
        }}
      />
    </>,
  );
  const even = { paddingLeft: 16, paddingRight: 16, paddingBottom: 16 };
  expect(screen.getByTestId("view")).toHaveStyle(even);
  expect(screen.getByTestId("list").props.contentContainerStyle).toMatchObject(
    even,
  );
});
