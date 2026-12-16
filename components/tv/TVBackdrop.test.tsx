import { render, screen } from "@testing-library/react-native";
import { Animated } from "react-native";
import { TVBackdrop } from "./TVBackdrop";

jest.mock("@/components/common/ItemImage", () => ({ ItemImage: () => null }));

const ITEM = { Id: "m1", Type: "Movie", Name: "Film" } as never;

describe("TVBackdrop", () => {
  // The sections under the header read on a bright still otherwise.
  test("darkens as the page scrolls when given its offset", async () => {
    await render(<TVBackdrop item={ITEM} scrollY={new Animated.Value(0)} />);
    expect(screen.getByTestId("tv-backdrop-dimming")).toBeTruthy();
  });

  test("stays as it is without a scroll offset", async () => {
    await render(<TVBackdrop item={ITEM} />);
    expect(screen.queryByTestId("tv-backdrop-dimming")).toBeNull();
  });
});
