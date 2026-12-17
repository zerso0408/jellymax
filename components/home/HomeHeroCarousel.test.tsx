import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { onlineManager } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { Dimensions } from "react-native";
import { apiAtom } from "@/providers/JellyfinProvider";
import { makeItems } from "@/test-utils/baseItems";
import type { makeApi } from "@/test-utils/jellyfinApi";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { appRouter } from "@/test-utils/stubModules";
import { HomeHeroCarousel } from "./HomeHeroCarousel";

let mockHeroCarouselAvailable = true;

jest.mock("@/modules", () => ({
  isHeroCarouselAvailable: () => mockHeroCarouselAvailable,
}));

// The slides have their own spec (HomeHeroWide.test.tsx): here the hero is
// what it is handed.
jest.mock("./HomeHeroWide", () => {
  const { viewStub } = jest.requireActual("@/test-utils/viewStub");
  return { HomeHeroWide: viewStub("hero-carousel") };
});

jest.mock(
  "@/providers/JellyfinProvider",
  () =>
    jest.requireActual("@/test-utils/jellyfinProvider").jellyfinProviderModule,
);

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);

let mockSettingsValue: Record<string, unknown> = {};

const setMockSettings = (overrides: Record<string, unknown> = {}) => {
  const { defaultValues } = jest.requireActual("@/utils/atoms/settings");
  mockSettingsValue = {
    ...defaultValues,
    showHeroCarousel: true,
    ...overrides,
  };
};

jest.mock("@/utils/atoms/settings", () => {
  const { defaultValues, TVTypographyScale } = jest.requireActual(
    "@/utils/atoms/settings",
  );
  mockSettingsValue = {
    ...defaultValues,
    showHeroCarousel: true,
  };
  return {
    TVTypographyScale,
    settingsAtom: jest.requireActual("jotai").atom(mockSettingsValue),
    effectiveSettingsAtom: jest.requireActual("jotai").atom(mockSettingsValue),
    useSettings: () => ({
      settings: mockSettingsValue,
      updateSettings: () => {},
      pluginSettings: undefined,
    }),
  };
});

const api = getDefaultStore().get(apiAtom) as ReturnType<typeof makeApi>;

const makeSeries = (count: number): BaseItemDto[] =>
  Array.from({ length: count }, (_, index) => ({
    Id: `series-${index}`,
    Name: `Latest Series ${index}`,
    Type: "Series",
  }));

const stubServer = ({
  resume = makeItems(2, "Resume", "Movie"),
  nextUp = makeItems(2, "NextUp", "Episode"),
  latestMovies = makeItems(3, "LatestMovie", "Movie"),
  latestTv = makeSeries(3),
  gate,
}: {
  resume?: BaseItemDto[];
  nextUp?: BaseItemDto[];
  latestMovies?: BaseItemDto[];
  latestTv?: BaseItemDto[];
  gate?: Promise<void>;
} = {}) => {
  const replyWith =
    <T,>(body: T) =>
    async (): Promise<[number, T]> => {
      if (gate) await gate;
      return [200, body];
    };

  api.mock.reset();
  api.mock
    .onGet(/\/UserItems\/Resume/)
    .reply(replyWith({ Items: resume, TotalRecordCount: resume.length }));
  api.mock
    .onGet(/\/Shows\/NextUp/)
    .reply(replyWith({ Items: nextUp, TotalRecordCount: nextUp.length }));
  api.mock.onGet(/\/Items\/Latest/).reply(async (config) => {
    if (gate) await gate;
    return [
      200,
      config.url?.includes("includeItemTypes=Movie") ? latestMovies : latestTv,
    ];
  });
};

// A phone-sized window unless a test says otherwise.
const testWindow = Dimensions.get("window");
beforeAll(() => {
  Dimensions.set({ window: { ...testWindow, width: 402, height: 874 } });
});
afterAll(() => {
  Dimensions.set({ window: testWindow });
});

describe("HomeHeroCarousel", () => {
  beforeEach(() => {
    mockHeroCarouselAvailable = true;
    onlineManager.setOnline(true);
    setMockSettings();
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    api.mock.reset();
  });

  it("mounts the hero with empty items and filterSections while loading", async () => {
    let releaseRequests!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseRequests = resolve;
    });
    stubServer({ gate });

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    const hero = screen.getByTestId("hero-carousel");
    expect(hero.props.items).toEqual([]);
    expect(hero.props.filterSections).toEqual([]);

    await act(async () => {
      releaseRequests();
    });
    await waitFor(() =>
      expect(
        screen.getByTestId("hero-carousel").props.items.length,
      ).toBeGreaterThan(0),
    );
  });

  it("passes resolved items and filterSections once populated", async () => {
    stubServer();

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(
        screen.getByTestId("hero-carousel").props.items.length,
      ).toBeGreaterThan(0),
    );

    const hero = screen.getByTestId("hero-carousel");
    expect(hero.props.items.length).toBe(10);
    expect(hero.props.filterSections.length).toBeGreaterThan(0);
  });

  it("keeps filterSections while removing the last filter loads its replacement", async () => {
    setMockSettings({ hiddenHomeHeroSections: ["nextUp"] });
    stubServer();
    const { rerender } = await render(<HomeHeroCarousel />, {
      wrapper: QueryWrapper,
    });
    await waitFor(() =>
      expect(
        screen.getByTestId("hero-carousel").props.items.length,
      ).toBeGreaterThan(0),
    );

    let releaseRequests!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseRequests = resolve;
    });
    stubServer({ gate });
    setMockSettings();
    await rerender(<HomeHeroCarousel />);

    expect(
      screen.getByTestId("hero-carousel").props.filterSections.length,
    ).toBeGreaterThan(0);

    await act(async () => {
      releaseRequests();
    });
    await waitFor(() =>
      expect(
        screen.getByTestId("hero-carousel").props.items.length,
      ).toBeGreaterThan(0),
    );
  });

  it("keeps filterSections when the last filter is cleared before the first load ends", async () => {
    setMockSettings({ hiddenHomeHeroSections: ["nextUp"] });
    let releaseRequests!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseRequests = resolve;
    });
    stubServer({ gate });
    const { rerender } = await render(<HomeHeroCarousel />, {
      wrapper: QueryWrapper,
    });

    setMockSettings();
    await rerender(<HomeHeroCarousel />);

    expect(
      screen.getByTestId("hero-carousel").props.filterSections.length,
    ).toBeGreaterThan(0);

    await act(async () => {
      releaseRequests();
    });
    await waitFor(() =>
      expect(
        screen.getByTestId("hero-carousel").props.items.length,
      ).toBeGreaterThan(0),
    );
  });

  it("returns null when settled empty with no active filters", async () => {
    stubServer({
      resume: [],
      nextUp: [],
      latestMovies: [],
      latestTv: [],
    });

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(screen.queryByTestId("hero-carousel")).toBeNull(),
    );
  });

  it("stays mounted with filterSections when settled empty with active filters", async () => {
    setMockSettings({ hiddenHomeHeroSections: ["nextUp"] });
    stubServer({
      resume: [],
      nextUp: [],
      latestMovies: [],
      latestTv: [],
    });

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(
        screen.getByTestId("hero-carousel").props.filterSections.length,
      ).toBeGreaterThan(0),
    );
    expect(screen.getByTestId("hero-carousel").props.items).toEqual([]);
  });

  it("hands the bleed under the header to the hero", async () => {
    stubServer();
    await render(<HomeHeroCarousel bleedTop={100} />, {
      wrapper: QueryWrapper,
    });
    expect(screen.getByTestId("hero-carousel").props.bleedTop).toBe(100);
  });

  it("returns null when showHeroCarousel is false", async () => {
    setMockSettings({ showHeroCarousel: false });
    stubServer();

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    expect(screen.queryByTestId("hero-carousel")).toBeNull();
  });

  it("returns null when the native hero carousel module is unavailable", async () => {
    mockHeroCarouselAvailable = false;
    stubServer();

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    expect(screen.queryByTestId("hero-carousel")).toBeNull();
  });

  it("returns null when the query is paused offline with no cached data", async () => {
    onlineManager.setOnline(false);
    stubServer();

    const { unmount } = await render(<HomeHeroCarousel />, {
      wrapper: QueryWrapper,
    });

    expect(screen.queryByTestId("hero-carousel")).toBeNull();
    await unmount();
  });

  // Regression: unfolding a foldable phone (or resizing a tablet window) used
  // to bake live windowWidth into every slide's backdropUrl, invalidating
  // image caches and blinking the carousel back to its placeholder.
  it("keeps items and backdropUrl stable when the window width changes", async () => {
    const initialWindow = Dimensions.get("window");
    const movies = makeItems(2, "Movie", "Movie").map((item, index) => ({
      ...item,
      BackdropImageTags: [`backdrop-movie-${index}`],
    }));
    const episodes = makeItems(2, "Episode", "Episode").map((item, index) => ({
      ...item,
      ParentBackdropItemId: `series-parent-${index}`,
      ParentBackdropImageTags: [`parent-backdrop-${index}`],
    }));
    stubServer({
      resume: movies,
      nextUp: episodes,
      latestMovies: [],
      latestTv: [],
    });

    try {
      Dimensions.set({
        window: { ...initialWindow, width: 380 },
      });

      await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

      await waitFor(() =>
        expect(screen.getByTestId("hero-carousel").props.items.length).toBe(4),
      );

      const beforeHero = screen.getByTestId("hero-carousel");
      const beforeItems = beforeHero.props.items;
      const beforeUrls = beforeItems.map(
        (item: { backdropUrl: string | null }) => item.backdropUrl,
      );

      expect(beforeUrls.every((url: string | null) => Boolean(url))).toBe(true);

      await act(async () => {
        // A phone on its side.
        Dimensions.set({
          window: { ...initialWindow, width: 800, height: 400 },
        });
      });

      const afterHero = screen.getByTestId("hero-carousel");
      const afterItems = afterHero.props.items;
      const afterUrls = afterItems.map(
        (item: { backdropUrl: string | null }) => item.backdropUrl,
      );

      expect(afterItems).toBe(beforeItems);
      expect(afterUrls).toEqual(beforeUrls);
    } finally {
      await act(async () => {
        Dimensions.set({ window: initialWindow });
      });
    }
  });

  it("requests a backdrop wide enough for a low-density tablet", async () => {
    const initialWindow = Dimensions.get("window");
    stubServer({
      resume: makeItems(1, "Movie", "Movie").map((item) => ({
        ...item,
        BackdropImageTags: ["backdrop"],
      })),
      nextUp: [],
      latestMovies: [],
      latestTv: [],
    });

    try {
      Dimensions.set({
        window: { ...initialWindow, width: 1280, height: 500, scale: 1 },
      });

      await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

      await waitFor(() =>
        expect(screen.getByTestId("hero-carousel").props.items.length).toBe(1),
      );

      const [{ backdropUrl }] = screen.getByTestId("hero-carousel").props.items;
      expect(new URL(backdropUrl).searchParams.get("fillWidth")).toBe("2000");
    } finally {
      await act(async () => {
        Dimensions.set({ window: initialWindow });
      });
    }
  });

  it("opens the title pressed", async () => {
    stubServer({
      resume: makeItems(2, "Resume", "Movie"),
      nextUp: [],
      latestMovies: [],
      latestTv: [],
    });
    appRouter.push.mockClear();

    await render(<HomeHeroCarousel />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(screen.getByTestId("hero-carousel").props.items.length).toBe(2),
    );
    const hero = screen.getByTestId("hero-carousel");
    await act(async () => hero.props.onItemPress(hero.props.items[0].id));
    expect(appRouter.push).toHaveBeenCalledTimes(1);
  });
});
