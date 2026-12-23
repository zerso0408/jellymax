import { render, screen } from "@testing-library/react-native";
import { Dimensions, Platform, Text } from "react-native";
import { LibrarySidebarFrame } from "./LibrarySidebar";

// The page's own stack navigation: what the sidebar asks of its header.
let mockRoutesBelow: string[] = [];
const mockSetOptions = jest.fn();
jest.mock("expo-router", () => {
  const actual = jest.requireActual("@/test-utils/expoRouterModule");
  const navigation = {
    setOptions: (options: object) => mockSetOptions(options),
    getState: () => ({
      index: mockRoutesBelow.length,
      routes: [...mockRoutesBelow, "here"].map((name) => ({ name })),
    }),
  };
  return { ...actual, useNavigation: () => navigation };
});
/** A page of the music library, opened over `mockRoutesBelow`. */
const renderPage = () =>
  render(
    <LibrarySidebarFrame>
      <Text>page</Text>
    </LibrarySidebarFrame>,
  );

beforeEach(() => {
  jest.replaceProperty(Platform, "OS", "web" as never);
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 1280, height: 800, scale: 1, fontScale: 1 });
});
afterEach(() => {
  mockRoutesBelow = [];
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test("a narrow window keeps the page's own header", async () => {
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 700, height: 800, scale: 1, fontScale: 1 });
  mockRoutesBelow = ["index"];
  await renderPage();
  expect(screen.getByText("page")).toBeTruthy();
  expect(mockSetOptions).not.toHaveBeenCalled();
});

test("opened from the tab's page, its header drops the back button", async () => {
  mockRoutesBelow = ["index"];
  await renderPage();
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
  });
});

test("on an iPad its header drops the title, its own row there", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  mockRoutesBelow = ["index"];
  await renderPage();
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
    headerTitle: "",
  });
  await screen.unmount();
  // Gone with the sidebar: the header gets both back.
  expect(mockSetOptions).toHaveBeenLastCalledWith({
    headerBackVisible: true,
    headerTitle: undefined,
  });
  Object.defineProperty(Platform, "isPad", {
    value: undefined,
    configurable: true,
  });
});

test("opened from elsewhere (Home's See all), it keeps its way back", async () => {
  mockRoutesBelow = ["index", "items/page"];
  await renderPage();
  expect(mockSetOptions).not.toHaveBeenCalled();
});
