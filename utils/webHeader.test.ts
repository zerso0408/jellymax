import { Platform } from "react-native";
import { WEB_HEADER_HEIGHT, WEB_TAB_BAR_HEIGHT } from "@/constants/WebHeader";

const load = (os: string) => {
  jest.resetModules();
  jest.doMock("react-native", () => ({ Platform: { ...Platform, OS: os } }));
  return require("./webHeader") as typeof import("./webHeader");
};

afterEach(() => jest.dontMock("react-native"));

it("gives the web header its height, also for a page with its own style", () => {
  const { webHeaderOptions, webHeaderSize } = load("web");
  expect(webHeaderSize).toEqual({ height: WEB_HEADER_HEIGHT });
  expect(webHeaderOptions.headerStyle).toMatchObject({
    height: WEB_HEADER_HEIGHT,
  });
});

it.each(["ios", "android"])("leaves the native header alone on %s", (os) => {
  const { webHeaderOptions, webHeaderSize } = load(os);
  expect(webHeaderOptions).toEqual({});
  expect(webHeaderSize).toBeUndefined();
});

it("fits the tabs inside the header", () => {
  expect(WEB_TAB_BAR_HEIGHT).toBeLessThan(WEB_HEADER_HEIGHT);
});
