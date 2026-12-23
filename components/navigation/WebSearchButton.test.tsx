import { fireEvent, render, screen } from "@testing-library/react-native";
import { takeSearchFocusRequest } from "@/hooks/useDesktopShortcuts";
import { WebSearchButton } from "./WebSearchButton";

const mockDismissTo = jest.fn();
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ dismissTo: mockDismissTo }),
}));

test("opens the search page and asks it for the keyboard", async () => {
  await render(<WebSearchButton />);
  await fireEvent.press(screen.getByRole("button", { name: "tabs.search" }));
  expect(mockDismissTo).toHaveBeenCalledWith("/(auth)/(tabs)/(search)");
  expect(takeSearchFocusRequest()).toBe(true);
});
