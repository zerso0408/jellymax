import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { SearchTopHit } from "./SearchTopHit";

jest.mock("@/components/common/TouchableItemRouter", () => {
  const { View } = jest.requireActual("react-native");
  return {
    TouchableItemRouter: ({ children, testID }: any) => (
      <View testID={testID}>{children}</View>
    ),
  };
});
jest.mock("@/hooks/useItemQuery", () => ({
  useItemQuery: () => ({ data: { Overview: "Ein Dieb und seine Crew." } }),
}));
const mockPlayMedia = jest.fn();
jest.mock("@/hooks/usePlayMedia", () => ({
  usePlayMedia: () => mockPlayMedia,
}));
jest.mock(
  "@/components/common/ServerImage",
  () => jest.requireActual("@/test-utils/serverImage").serverImageModule,
);

const testWindow = Dimensions.get("window");
const setWindow = async (width: number, height: number) => {
  await act(async () => {
    Dimensions.set({ window: { ...testWindow, width, height } });
  });
};

afterEach(async () => {
  await act(async () => {
    Dimensions.set({ window: testWindow });
  });
});

const film: BaseItemDto = {
  Id: "m1",
  Type: "Movie",
  Name: "Lift",
  ProductionYear: 2024,
  UserData: { PlaybackPositionTicks: 99, Key: "m1" },
};

describe("SearchTopHit", () => {
  it("draws the large card with the overview and Play in a large window", async () => {
    await setWindow(820, 1180);
    mockPlayMedia.mockClear();
    await render(<SearchTopHit item={film} />);

    expect(screen.getByText("Ein Dieb und seine Crew.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("search-top-hit-play"));
    expect(mockPlayMedia).toHaveBeenCalledWith(
      { itemId: "m1", offline: false, playbackPositionTicks: 99 },
      { item: film },
    );
  });

  it("offers no Play for a series", async () => {
    await setWindow(820, 1180);
    await render(
      <SearchTopHit item={{ Id: "s1", Type: "Series", Name: "The Rookie" }} />,
    );
    expect(screen.queryByTestId("search-top-hit-play")).toBeNull();
  });

  it("keeps the phone's card on a phone", async () => {
    await setWindow(402, 874);
    await render(<SearchTopHit item={film} />);

    expect(screen.queryByTestId("search-top-hit-play")).toBeNull();
    expect(screen.queryByText("Ein Dieb und seine Crew.")).toBeNull();
  });
});
