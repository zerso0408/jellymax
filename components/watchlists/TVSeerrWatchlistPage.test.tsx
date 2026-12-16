import { act, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { pendingIdleCallbacks } from "@/test-utils/idleCallback";
import { stubReactNative } from "@/test-utils/reactNative";
import { tvOptionModalAtom } from "@/utils/atoms/tvOptionModal";
import { TVSeerrWatchlistPage } from "./TVSeerrWatchlistPage";

// No native view behind TVFocusGuideView in the test renderer.
const RN = jest.requireActual("react-native");
Object.defineProperty(RN, "TVFocusGuideView", {
  value: RN.View,
  configurable: true,
});

let mockFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockFocused }));
jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
// The retry button pulls the app's providers in through its focus animation.
jest.mock("@/components/tv/TVButton", () => ({ TVButton: () => null }));
jest.mock("@/hooks/useSeerr", () => ({ useSeerr: () => ({ seerrApi: {} }) }));
jest.mock("@/constants/TVTypography", () => ({
  useScaledTVTypography: () => ({ title: 40, body: 30, heading: 32 }),
}));

const title = (tmdbId: number) => ({
  entry: { tmdbId, mediaType: "movie" as const, title: `Film ${tmdbId}` },
});
let mockTitles = [title(1), title(2), title(3)];
jest.mock("@/hooks/useSeerrWatchlist", () => ({
  useSeerrWatchlistShelves: () => ({
    shelves: [{ shelf: "available", titles: mockTitles }],
    visibleCount: mockTitles.length,
    data: mockTitles.map((t) => t.entry),
    isLoading: false,
    isFetching: false,
    errorUpdateCount: 0,
    refetch: jest.fn(),
  }),
}));
const mockOpenMenu = jest.fn();
jest.mock("@/hooks/useSeerrWatchlistMenu", () => ({
  useSeerrWatchlistMenu: () => mockOpenMenu,
}));

// The card as the page hands it over: its title, whether it asks for the
// focus, its badges and its long press.
const mockLongPresses = new Map<number, () => void>();
const mockBadges = new Map<number, string | undefined>();
jest.mock("@/components/tv/TVSeerrPosterCard", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    TVSeerrPosterCard: (props: {
      item: { id: number };
      hasTVPreferredFocus?: boolean;
      onLongPress?: () => void;
      badges?: string;
    }) => {
      mockLongPresses.set(props.item.id, props.onLongPress!);
      mockBadges.set(props.item.id, props.badges);
      return (
        <Text testID={`card-${props.item.id}`}>
          {props.hasTVPreferredFocus ? "focused" : "idle"}
        </Text>
      );
    },
  };
});

const renderPage = async (store: ReturnType<typeof createStore>) => {
  const tree = () => (
    <JotaiProvider store={store}>
      <TVSeerrWatchlistPage />
    </JotaiProvider>
  );
  const view = await render(tree());
  return { rerender: () => view.rerender(tree()) };
};

/** Long-presses a card, opens the menu, lets `whileOpen` act, closes it. */
const openMenuOn = async (
  store: ReturnType<typeof createStore>,
  rerender: () => Promise<void> | void,
  id: number,
  whileOpen: () => void = () => {},
) => {
  await act(async () => {
    mockLongPresses.get(id)!();
    store.set(tvOptionModalAtom, {
      title: "",
      options: [],
      onSelect: () => {},
    });
  });
  whileOpen();
  await act(async () => {
    await rerender();
    store.set(tvOptionModalAtom, null);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  mockFocused = true;
  mockTitles = [title(1), title(2), title(3)];
  mockLongPresses.clear();
  mockBadges.clear();
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

test("android TV: the next card takes the focus when the menu removed one", async () => {
  stubReactNative({ OS: "android", isTV: true });
  const store = createStore();
  const { rerender } = await renderPage(store);
  expect(screen.getByTestId("card-1").props.children).toBe("idle");

  await openMenuOn(store, rerender, 2, () => {
    mockTitles = [title(1), title(3)];
  });

  // Not before the idle task: the modal's focus trap must be gone first.
  expect(pendingIdleCallbacks()).toBe(1);
  expect(screen.getByTestId("card-3").props.children).toBe("idle");

  await act(async () => {
    jest.runAllTimers();
  });

  expect(screen.getByTestId("card-3").props.children).toBe("focused");
  expect(screen.getByTestId("card-1").props.children).toBe("idle");
});

test("android TV: the same card takes the focus back when it stayed", async () => {
  stubReactNative({ OS: "android", isTV: true });
  const store = createStore();
  const { rerender } = await renderPage(store);

  await openMenuOn(store, rerender, 1);
  await act(async () => {
    jest.runAllTimers();
  });

  expect(screen.getByTestId("card-1").props.children).toBe("focused");
});

test("android TV: waits for the screen's focus before asking", async () => {
  stubReactNative({ OS: "android", isTV: true });
  const store = createStore();
  const { rerender } = await renderPage(store);
  mockFocused = false;

  await openMenuOn(store, rerender, 1);
  expect(pendingIdleCallbacks()).toBe(0);

  mockFocused = true;
  await act(async () => {
    await rerender();
  });
  await act(async () => {
    jest.runAllTimers();
  });
  expect(screen.getByTestId("card-1").props.children).toBe("focused");
});

test("tvOS: no card asks for the focus on mount nor after the menu", async () => {
  stubReactNative({ OS: "ios", isTV: true });
  const store = createStore();
  const { rerender } = await renderPage(store);
  // A tab root: nothing takes the focus off the tab bar as it mounts.
  for (const id of [1, 2, 3]) {
    expect(screen.getByTestId(`card-${id}`).props.children).toBe("idle");
  }

  await openMenuOn(store, rerender, 1);
  expect(pendingIdleCallbacks()).toBe(0);
});

// The headings already say the status, and the type badge covered the
// title printed on the poster.
test("the cards keep only the partly-available badge", async () => {
  stubReactNative({ OS: "ios", isTV: true });
  await renderPage(createStore());
  expect([...mockBadges.values()]).toEqual(["partial", "partial", "partial"]);
});

// The menu behind a long press is the only way to remove a title.
test("tells how to reach the menu", async () => {
  stubReactNative({ OS: "ios", isTV: true });
  await renderPage(createStore());
  expect(screen.getByTestId("tv-watchlist-hold-hint")).toHaveTextContent(
    "watchlists.hold_hint_tv",
  );
});
