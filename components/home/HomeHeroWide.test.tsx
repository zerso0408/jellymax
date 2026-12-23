import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions, Platform } from "react-native";
import { HERO_AUTO_ADVANCE_MS } from "@/constants/HomeLayout";
import type { HeroCarouselItem } from "@/modules";
import { stubReactNative } from "@/test-utils/reactNative";
import { SidebarPaneWidthContext } from "@/utils/atoms/webSidebar";
import { HomeHeroWide, heroWideHeight } from "./HomeHeroWide";

// The filter menu opens a sheet through the global modal.
jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: () => null,
}));

const item = (id: string): HeroCarouselItem => ({
  id,
  title: `Title ${id}`,
  overview: "Overview",
  badges: ["2024"],
});

const testWindow = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: testWindow }));

const renderHero = (width: number, height: number, onItemPress = jest.fn()) => {
  Dimensions.set({ window: { ...testWindow, width, height } });
  return render(
    <HomeHeroWide
      items={[item("a"), item("b")]}
      filterSections={[]}
      filterLabel='Filter'
      onItemPress={onItemPress}
      onFilterToggle={() => {}}
    />,
  );
};

describe("heroWideHeight", () => {
  it("stands a phone's slide taller than wide", () => {
    expect(heroWideHeight(402, 874)).toBe(482);
  });

  it("keeps the rows below in view on a short phone", () => {
    expect(heroWideHeight(402, 600)).toBe(372);
  });

  it("draws a large window's slide half as tall as wide", () => {
    expect(heroWideHeight(820, 1180)).toBe(410);
  });
});

describe("HomeHeroWide", () => {
  it.each([
    ["a phone", 402, 874],
    ["an iPad", 820, 1180],
  ])(
    "draws full-width slides on %s and opens the one pressed",
    async (_device, width, height) => {
      const onItemPress = jest.fn();
      await renderHero(width, height, onItemPress);

      // The slide first; the page dot under it carries the title too.
      const [slide] = screen.getAllByLabelText("Title a");
      expect(slide).toHaveStyle({
        width,
        height: heroWideHeight(width, height),
      });

      fireEvent.press(slide);
      expect(onItemPress).toHaveBeenCalledWith("a");
    },
  );
});

describe("the hero beside the iPad's sidebar", () => {
  it("fits the pane, its pictures drawn at the window's width", async () => {
    Dimensions.set({ window: { ...testWindow, width: 1316, height: 915 } });
    await render(
      <SidebarPaneWidthContext value={1052}>
        <HomeHeroWide
          items={[item("a")]}
          filterSections={[]}
          filterLabel='Filter'
          onItemPress={() => {}}
          onFilterToggle={() => {}}
        />
      </SidebarPaneWidthContext>,
    );

    expect(screen.getAllByLabelText("Title a")[0]).toHaveStyle({
      width: 1052,
    });
    // A picture never resized with the sidebar, cut around its middle: a
    // new size decoded and masked every slide again and held the screen.
    expect(screen.getByTestId("hero-canvas")).toHaveStyle({
      width: 1316,
      left: -132,
    });
  });
});

describe("the hero under a transparent header", () => {
  it("reaches up to the screen's edge, the page in its colours", async () => {
    Dimensions.set({ window: { ...testWindow, width: 402, height: 874 } });
    await render(
      <HomeHeroWide
        items={[item("a")]}
        filterSections={[]}
        filterLabel='Filter'
        onItemPress={() => {}}
        onFilterToggle={() => {}}
        bleedTop={100}
      />,
    );

    const [slide] = screen.getAllByLabelText("Title a");
    expect(slide).toHaveStyle({ height: heroWideHeight(402, 874) + 100 });
    expect(screen.getByTestId("hero-ambient")).toBeTruthy();
  });
});

describe("the hero moving on by itself", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const selectedDot = () =>
    screen
      .getAllByRole("button")
      .find((b) => b.props.accessibilityState?.selected)?.props
      .accessibilityLabel;

  it("shows the next slide once the current one's bar has filled", async () => {
    await render(
      <HomeHeroWide
        items={[item("a"), item("b"), item("c")]}
        filterSections={[]}
        filterLabel='Filter'
        onItemPress={() => {}}
        onFilterToggle={() => {}}
      />,
    );
    expect(selectedDot()).toBe("Title a");
    expect(screen.getByTestId("hero-dot-fill")).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS - 1);
    });
    expect(selectedDot()).toBe("Title a");
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(selectedDot()).toBe("Title b");
  });

  it("starts over after the last slide", async () => {
    await render(
      <HomeHeroWide
        items={[item("a"), item("b")]}
        filterSections={[]}
        filterLabel='Filter'
        onItemPress={() => {}}
        onFilterToggle={() => {}}
      />,
    );
    for (const expected of ["Title b", "Title a"]) {
      await act(async () => {
        jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS);
      });
      expect(selectedDot()).toBe(expected);
    }
  });

  it("holds while the user drags", async () => {
    await render(
      <HomeHeroWide
        items={[item("a"), item("b")]}
        filterSections={[]}
        filterLabel='Filter'
        onItemPress={() => {}}
        onFilterToggle={() => {}}
      />,
    );
    const list = screen.getByTestId("hero-slides");
    await act(async () => list.props.onScrollBeginDrag());
    await act(async () => {
      jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS * 2);
    });
    expect(selectedDot()).toBe("Title a");
  });

  it("moves on again once a drag is let go with no swing", async () => {
    await render(
      <HomeHeroWide
        items={[item("a"), item("b")]}
        filterSections={[]}
        filterLabel='Filter'
        onItemPress={() => {}}
        onFilterToggle={() => {}}
      />,
    );
    const list = screen.getByTestId("hero-slides");
    await act(async () => list.props.onScrollBeginDrag());
    await act(async () =>
      list.props.onScrollEndDrag({
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          velocity: { x: 0, y: 0 },
          layoutMeasurement: { width: 402, height: 482 },
          contentSize: { width: 804, height: 482 },
        },
      }),
    );
    await act(async () => {
      jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS);
    });
    expect(selectedDot()).toBe("Title b");
  });

  it("stays put with a single slide", async () => {
    await render(
      <HomeHeroWide
        items={[item("a")]}
        filterSections={[]}
        filterLabel='Filter'
        onItemPress={() => {}}
        onFilterToggle={() => {}}
      />,
    );
    await act(async () => {
      jest.advanceTimersByTime(HERO_AUTO_ADVANCE_MS * 2);
    });
    expect(screen.queryByTestId("hero-dot-fill")).toBeNull();
  });
});

// The masked view's web version drew its black mask over the hero instead of
// the picture.
it("shows the picture in the browser, faded by CSS", async () => {
  const restore = Platform.OS;
  stubReactNative({ OS: "web" });
  try {
    await renderHero(1200, 900);
    const [picture] = screen.getAllByTestId("hero-picture");
    expect(picture).toHaveStyle({
      maskImage: "linear-gradient(to bottom, #000 62%, transparent 100%)",
    } as object);
    // The header over it is solid black: without the shade the picture just
    // stopped there.
    expect(screen.getAllByTestId("hero-top-shade")).not.toHaveLength(0);
  } finally {
    stubReactNative({ OS: restore as "ios" });
  }
});
