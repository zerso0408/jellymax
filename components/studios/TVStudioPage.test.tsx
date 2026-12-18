import { fireEvent, render, screen } from "@testing-library/react-native";
import { TVPadding } from "@/constants/TVSizes";
import { TVOS_TAB_BAR_TOP_INSET } from "@/constants/Values";
import { UnderNativeTabs } from "@/test-utils/nativeTabs";
import { stubReactNative } from "@/test-utils/reactNative";
import { scaleSize } from "@/utils/scaleSize";
import { TVStudioPage } from "./TVStudioPage";

const mockLoadMore = jest.fn();
let mockTopInset = 0;
let mockIsTouched = false;

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({
    top: mockTopInset,
    right: 0,
    bottom: 0,
    left: 0,
  }),
}));

jest.mock("@/hooks/useStudioItems", () => ({
  useStudioItems: () => ({
    studio: { Name: "Ghibli" },
    items: [{ Id: "a", Name: "a" }],
    isLoading: false,
    loadMore: mockLoadMore,
    filters: { isTouched: mockIsTouched },
  }),
}));
// The poster is not what is under test, and it reaches for native modules.
jest.mock("@/components/tv/TVPosterCard", () => ({
  TVPosterCard: ({ hasTVPreferredFocus }: { hasTVPreferredFocus: boolean }) => {
    const { View } = jest.requireActual("react-native");
    return <View testID='poster' hasTVPreferredFocus={hasTVPreferredFocus} />;
  },
}));
jest.mock("@/components/filters/TVTitleFilterToolbar", () => ({
  TVTitleFilterToolbar: () => null,
}));
jest.mock("@/components/common/TouchableItemRouter", () => ({
  getItemNavigation: () => "/",
}));
jest.mock("@/hooks/useTVItemActionModal", () => ({
  useTVItemActionModal: () => ({ showItemActions: jest.fn() }),
}));
jest.mock("@/constants/TVSizes", () => ({
  ...jest.requireActual("@/constants/TVSizes"),
  useScaledTVSizes: () => ({
    padding: { horizontal: 60 },
    gaps: { item: 24 },
    posters: { poster: 300 },
  }),
}));
jest.mock("@/constants/TVTypography", () => ({
  useScaledTVTypography: () => ({ title: 40, body: 24 }),
}));

const SCREEN_HEIGHT = 1080;

const layOut = async (contentHeight: number) => {
  await render(<TVStudioPage studioId='studio-1' />, {
    wrapper: UnderNativeTabs,
  });
  const list = screen.getByTestId("studio-grid");
  await fireEvent(list, "layout", {
    nativeEvent: { layout: { height: SCREEN_HEIGHT } },
  });
  await fireEvent(list, "contentSizeChange", 1920, contentHeight);
};

describe("TVStudioPage", () => {
  beforeEach(() => {
    stubReactNative();
    mockTopInset = 0;
    mockIsTouched = false;
  });

  // A filter mounts the grid again while its sheet is open: a poster asking
  // for the focus then takes it out of the sheet.
  test("opens on its first poster, and leaves the focus alone once filtered", async () => {
    stubReactNative({ OS: "ios", isTV: true });
    const page = <TVStudioPage studioId='studio-1' />;
    const { rerender } = await render(page, { wrapper: UnderNativeTabs });
    const poster = () => screen.getByTestId("poster").props;
    expect(poster().hasTVPreferredFocus).toBe(true);

    mockIsTouched = true;
    await rerender(<TVStudioPage studioId='studio-1' by='studio' />);
    expect(poster().hasTVPreferredFocus).toBe(false);

    mockIsTouched = false;
    await rerender(<TVStudioPage studioId='studio-1' />);
    expect(poster().hasTVPreferredFocus).toBe(false);
  });

  // The native tabs inset a page's scroll view by the bar it already clears,
  // which left a hole over the posters. They only look at first children.
  test("keeps its scroll view out of the native tabs' reach", async () => {
    stubReactNative({ OS: "ios", isTV: true });
    await render(<TVStudioPage studioId='studio-1' />, {
      wrapper: UnderNativeTabs,
    });

    const list = screen.getByTestId("studio-grid");
    expect(list.props.contentInsetAdjustmentBehavior).toBe("never");
    expect(list.parent?.children[0]).not.toBe(list);
  });

  test.each([60, 157])(
    "uses standard Apple TV spacing with inset %i",
    async (inset) => {
      stubReactNative({ OS: "ios", isTV: true });
      mockTopInset = scaleSize(inset);

      await render(<TVStudioPage studioId='studio-1' />, {
        wrapper: UnderNativeTabs,
      });

      expect(
        screen.getByTestId("studio-grid").props.contentContainerStyle,
      ).toMatchObject({
        paddingTop: scaleSize(TVOS_TAB_BAR_TOP_INSET + TVPadding.vertical),
      });
    },
  );

  test("keeps the existing Android TV spacing", async () => {
    stubReactNative({ OS: "android", isTV: true });
    mockTopInset = 17;

    await render(<TVStudioPage studioId='studio-1' />, {
      wrapper: UnderNativeTabs,
    });

    expect(
      screen.getByTestId("studio-grid").props.contentContainerStyle,
    ).toMatchObject({ paddingTop: 117 });
  });

  // The next page is asked for on scroll, and a grid no taller than the
  // screen never scrolls: at the smallest poster size a page fits on it.
  test("asks for the next page when the first does not fill the screen", async () => {
    await layOut(SCREEN_HEIGHT - 200);

    expect(mockLoadMore).toHaveBeenCalled();
  });

  test("leaves a grid taller than the screen to its scrolling", async () => {
    await layOut(SCREEN_HEIGHT * 2);

    expect(mockLoadMore).not.toHaveBeenCalled();
  });
});
