import { act, renderHook } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";
import { Dimensions } from "react-native";
import {
  currentWindow,
  holdWindow,
  PageBehindPlayerContext,
} from "@/utils/desktop/heldWindow";
import { PaneWindowContext } from "@/utils/desktop/paneWindow";
import useWindowDimensions from "./useWindowDimensions";

const resize = (width: number, height: number) =>
  act(async () => {
    const size = { width, height, scale: 1, fontScale: 1 };
    Dimensions.set({ window: size, screen: size });
  });

const Behind = ({ children }: PropsWithChildren) => (
  <PageBehindPlayerContext.Provider value={true}>
    {children}
  </PageBehindPlayerContext.Provider>
);

beforeEach(() => resize(1280, 800));

// Going full screen rendered every page under the player before the player.
test("a page under the player does not render while the window changes", async () => {
  let renders = 0;
  const page = await renderHook(
    () => {
      renders++;
      return useWindowDimensions().width;
    },
    { wrapper: Behind },
  );
  const release = holdWindow();
  renders = 0;

  await resize(1295, 810);
  await resize(2560, 1440);
  expect(page.result.current).toBe(1280);
  expect(renders).toBe(0);

  await act(async () => release());
  expect(page.result.current).toBe(2560);
});

test("back at the old size, letting go renders nothing", async () => {
  let renders = 0;
  await renderHook(
    () => {
      renders++;
      return useWindowDimensions();
    },
    { wrapper: Behind },
  );
  const release = holdWindow();
  renders = 0;
  await resize(2560, 1440);
  await resize(1280, 800);
  await act(async () => release());
  expect(renders).toBe(0);
});

test("the player and everything else follow the window", async () => {
  const player = await renderHook(() => useWindowDimensions().width);
  const release = holdWindow();
  await resize(2560, 1440);
  expect(player.result.current).toBe(2560);
  release();
});

test("an old player's release leaves the next one's hold", async () => {
  const page = await renderHook(() => useWindowDimensions().width, {
    wrapper: Behind,
  });
  const first = holdWindow();
  await resize(1400, 900);
  const second = holdWindow();
  await act(async () => first());
  await resize(2560, 1440);
  expect(page.result.current).toBe(1400);
  await act(async () => second());
  expect(page.result.current).toBe(2560);
});

test("beside the app's sidebar a page goes by the room it leaves", async () => {
  const { result } = await renderHook(() => useWindowDimensions(), {
    wrapper: ({ children }: PropsWithChildren) => (
      <PaneWindowContext value={{ paneWidth: 736, windowWidth: 1000 }}>
        {children}
      </PaneWindowContext>
    ),
  });
  expect(result.current).toEqual({ ...currentWindow(), width: 736 });
});
