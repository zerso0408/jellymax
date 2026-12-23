import { render, screen } from "@testing-library/react-native";
import { Platform, StyleSheet, Text } from "react-native";
import { WEB_ACTION_CELL_WIDTH } from "@/constants/HomeLayout";
import { ItemActionCell } from "./ItemActionCell";

let mockIsLarge = true;
jest.mock("@/hooks/useLargeWindow", () => ({
  useLargeWindow: () => ({ isLarge: mockIsLarge, cardScale: 1 }),
}));

const cellStyle = async () => {
  await render(
    <ItemActionCell label='Favorite'>
      <Text>button</Text>
    </ItemActionCell>,
  );
  return StyleSheet.flatten(screen.getByTestId("item-action-cell").props.style);
};

describe("ItemActionCell", () => {
  beforeEach(() => {
    mockIsLarge = true;
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps its own width in a large browser window", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const style = await cellStyle();
    expect(style.width).toBe(WEB_ACTION_CELL_WIDTH);
    expect(style.flex).toBeUndefined();
  });

  it("shares the row in a small browser window", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    mockIsLarge = false;
    expect((await cellStyle()).flex).toBe(1);
  });

  it("shares the row on an iPad", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    const style = await cellStyle();
    expect(style.flex).toBe(1);
    expect(style.width).toBeUndefined();
  });
});
