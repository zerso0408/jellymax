import { render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { Platform } from "react-native";
import { AudiobookSearchBar } from "./AudiobookSearchBar";

jest.mock("@/providers/GlobalModalProvider", () => ({
  useGlobalModal: () => ({ showModal: jest.fn(), hideModal: jest.fn() }),
}));

const os = Platform.OS;
beforeEach(() => {
  Platform.OS = "web";
});
afterEach(() => {
  Platform.OS = os;
});

const bar = (filter: ComponentProps<typeof AudiobookSearchBar>["filter"]) => (
  <AudiobookSearchBar
    search=''
    onSearch={jest.fn()}
    sort='title'
    onSort={jest.fn()}
    filter={filter}
    onFilter={jest.fn()}
  />
);

// The accent is white, so the icon alone no longer says books are left out.
test("a filter in use has a dot in the browser", async () => {
  await render(bar("started"));
  expect(screen.getByTestId("audiobook-filter-dot")).toBeTruthy();
});

test("without a filter there is none", async () => {
  await render(bar("all"));
  expect(screen.queryByTestId("audiobook-filter-dot")).toBeNull();
});
