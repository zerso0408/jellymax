import { Platform } from "react-native";
import { copyText } from "./copyText";

let mockNativeModule: object | null = null;
jest.mock("expo-modules-core", () => ({
  requireOptionalNativeModule: () => mockNativeModule,
}));
const mockSetString = jest.fn(async (_text: string) => true);
jest.mock("expo-clipboard", () => ({
  setStringAsync: (text: string) => mockSetString(text),
}));

const platform = Platform.OS;
afterEach(() => {
  Platform.OS = platform;
  mockNativeModule = null;
});

// The copy buttons did nothing in a browser and in the desktop app.
test("copies in a browser, which has no native module", async () => {
  Platform.OS = "web";
  await expect(copyText("123456")).resolves.toBe(true);
  expect(mockSetString).toHaveBeenCalledWith("123456");
});

test("copies through the native module on a phone", async () => {
  mockNativeModule = {};
  await expect(copyText("123456")).resolves.toBe(true);
  expect(mockSetString).toHaveBeenCalledWith("123456");
});

test("leaves the clipboard alone on a build without the module", async () => {
  await expect(copyText("123456")).resolves.toBe(false);
  expect(mockSetString).not.toHaveBeenCalled();
});

test("says so when the browser refuses", async () => {
  Platform.OS = "web";
  mockSetString.mockResolvedValueOnce(false);
  await expect(copyText("123456")).resolves.toBe(false);
});
