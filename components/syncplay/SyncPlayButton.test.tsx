import { render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { SyncPlayButton } from "./SyncPlayButton";

let mockGroup: { GroupId: string } | null = null;
jest.mock("@/providers/SyncPlayProvider", () => ({
  useSyncPlay: () => ({ group: mockGroup, available: true }),
}));
jest.mock("@/hooks/useSyncPlaySheet", () => ({
  useSyncPlaySheet: () => jest.fn(),
}));

const os = Platform.OS;
afterEach(() => {
  Platform.OS = os;
  mockGroup = null;
});

// The accent is white, so the icon alone no longer says one is in a group.
test("in a group the browser's button has a dot", async () => {
  Platform.OS = "web";
  mockGroup = { GroupId: "g" };
  await render(<SyncPlayButton />);
  expect(screen.getByTestId("syncplay-active-dot")).toBeTruthy();
});

test("outside a group it has none", async () => {
  Platform.OS = "web";
  await render(<SyncPlayButton />);
  expect(screen.queryByTestId("syncplay-active-dot")).toBeNull();
});

test("a phone's button stays as it was", async () => {
  Platform.OS = "ios";
  mockGroup = { GroupId: "g" };
  await render(<SyncPlayButton />);
  expect(screen.queryByTestId("syncplay-active-dot")).toBeNull();
});
