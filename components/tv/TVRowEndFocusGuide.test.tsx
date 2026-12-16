import { render, screen } from "@testing-library/react-native";
import { Platform, Text, View, type ViewInstance } from "react-native";
import { stubReactNative } from "@/test-utils/reactNative";
import { TVRowCardsWithEnd, TVRowEndFocusGuide } from "./TVRowEndFocusGuide";

stubReactNative({ isTV: true });

// The native focus engine sets the destinations, which Jest has none of:
// a plain view keeps them as props for the spec to read.
jest.mock("react-native/Libraries/Components/TV/TVFocusGuideView", () => {
  const { forwardRef } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: forwardRef((props: object, ref: unknown) => (
      <View ref={ref} {...props} />
    )),
  };
});

const someView = {} as ViewInstance;

// Jest's views have no native handle, which the guide waits for: here every
// view stands for one that has, unless a spec says otherwise.
const mockFindNodeHandle = jest.fn((_view: unknown): number | null => 1);
jest.mock("react-native/Libraries/ReactNative/RendererProxy", () => ({
  ...jest.requireActual("react-native/Libraries/ReactNative/RendererProxy"),
  findNodeHandle: (view: unknown) => mockFindNodeHandle(view),
}));

// From a card of a longer row past a shorter row's end, a press up or down
// found nothing to land on and did nothing (seen on the Apple TV library
// pane, 2026-12-16).
describe("TVRowEndFocusGuide", () => {
  test("takes the room after the row's last card and sends the focus to it", async () => {
    await render(<TVRowEndFocusGuide destination={someView} />);

    const guide = screen.getByTestId("tv-row-end-focus-guide");
    expect(guide.props.destinations).toEqual([someView]);
    expect(guide).toHaveStyle({
      flexGrow: 1,
      alignSelf: "stretch",
    });
  });

  // A guide given one throws as it sets it, which took whole screens down
  // in the suite.
  test("draws nothing for a destination with no native view", async () => {
    mockFindNodeHandle.mockReturnValueOnce(null);
    await render(<TVRowEndFocusGuide destination={someView} />);

    expect(screen.queryByTestId("tv-row-end-focus-guide")).toBeNull();
  });

  test("draws nothing until the last card is there", async () => {
    await render(<TVRowEndFocusGuide destination={null} />);

    expect(screen.queryByTestId("tv-row-end-focus-guide")).toBeNull();
  });

  test("draws nothing off TV, where nothing moves by focus", async () => {
    Object.defineProperty(Platform, "isTV", {
      value: false,
      configurable: true,
    });
    await render(<TVRowEndFocusGuide destination={someView} />);

    expect(screen.queryByTestId("tv-row-end-focus-guide")).toBeNull();
    Object.defineProperty(Platform, "isTV", {
      value: true,
      configurable: true,
    });
  });
});

describe("TVRowCardsWithEnd", () => {
  const names = ["One", "Two", "Three"];
  const card = (
    name: string,
    refSetter?: (node: ViewInstance | null) => void,
  ) => (
    <View key={name} ref={refSetter}>
      <Text>{name}</Text>
    </View>
  );

  test("draws every card and, once the last one is there, the guide", async () => {
    await render(<TVRowCardsWithEnd items={names} render={card} />);

    expect(screen.getByText("One")).toBeTruthy();
    expect(screen.getByText("Two")).toBeTruthy();
    expect(screen.getByText("Three")).toBeTruthy();
    const guide = screen.getByTestId("tv-row-end-focus-guide");
    // It aims at the last card itself, handed over through its ref.
    expect(guide.props.destinations).toHaveLength(1);
    expect(guide.props.destinations[0]).toBeTruthy();
  });

  test("draws nothing for a row without cards", async () => {
    await render(<TVRowCardsWithEnd items={[]} render={card} />);

    expect(screen.queryByTestId("tv-row-end-focus-guide")).toBeNull();
  });
});
