import { renderHook } from "@testing-library/react-native";
import { router } from "expo-router";
import { openDirectPlayer, usePlayerPageOpen } from "./openDirectPlayer";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

const request = { itemId: "item-2", offline: false };

beforeEach(() => jest.clearAllMocks());

test("opens the player page when none is up", () => {
  openDirectPlayer(request);
  expect(router.push).toHaveBeenCalledWith(
    expect.stringContaining("itemId=item-2"),
  );
  expect(router.replace).not.toHaveBeenCalled();
});

// A film sent to a TV that was already playing one ran both at once.
test("takes the place of a player page that is up", async () => {
  await renderHook(() => usePlayerPageOpen());
  openDirectPlayer(request);
  expect(router.replace).toHaveBeenCalledWith(
    expect.stringContaining("itemId=item-2"),
  );
  expect(router.push).not.toHaveBeenCalled();
});

test("opens a page again once the player was left", async () => {
  const page = await renderHook(() => usePlayerPageOpen());
  await page.unmount();
  openDirectPlayer(request);
  expect(router.push).toHaveBeenCalled();
});
