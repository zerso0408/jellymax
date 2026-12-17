import { fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import type { HeroCarouselItem } from "@/modules";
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
