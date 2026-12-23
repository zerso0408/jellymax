import { render, renderHook } from "@testing-library/react-native";
import { CurrentTabNote } from "@/components/CurrentTabNote";
import { useItemCardBehavior } from "@/components/cards/useItemCardBehavior";
import { currentTab, noteSegments } from "./currentTab";

let mockSegments: string[] = [];
const mockUseSegments = jest.fn(() => mockSegments);
jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouterModule"),
  useSegments: () => mockUseSegments(),
}));
const mockPush = jest.fn();
const mockRouter = { push: (href: unknown) => mockPush(href) };
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => mockRouter,
}));
jest.mock("@/components/common/TouchableItemRouter", () => ({
  itemRouter: (item: { Id: string }, from: string) =>
    `/(auth)/(tabs)/${from}/music/${item.Id}`,
}));
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/utils/atoms/api"),
);
jest.mock("@/components/common/ItemActionSheetHost", () => ({
  ItemActionSheetHost: () => null,
}));

afterEach(() => noteSegments([]));

test("follows the route, and is Home until there is one", async () => {
  expect(currentTab()).toBe("(home)");
  mockSegments = ["(auth)", "(tabs)", "(search)"];
  const view = await render(<CurrentTabNote />);
  expect(currentTab()).toBe("(search)");
  mockSegments = ["(auth)", "(tabs)", "(libraries)", "[libraryId]"];
  await view.rerender(<CurrentTabNote />);
  expect(currentTab()).toBe("(libraries)");
});

// Every row of every open page followed the route for the tab's name, and a tab
// switch gave all their posters a new press handler, so all of them drew again.
test("a row asks for the tab on the press, and does not follow the route", async () => {
  const music = { Id: "m1", CollectionType: "music" as const };
  const { result, rerender } = await renderHook(() =>
    useItemCardBehavior({ items: [music], kind: "wide" }),
  );
  const before = result.current.handlePress;
  noteSegments(["(auth)", "(tabs)", "(search)"]);
  await rerender({});
  expect(result.current.handlePress).toBe(before);
  expect(mockUseSegments).not.toHaveBeenCalled();

  result.current.handlePress("m1");
  expect(mockPush).toHaveBeenCalledWith(expect.stringContaining("/(search)/"));
});
