import { Paths } from "expo-file-system";
import { getFreeDiskStorageAsync } from "expo-file-system/legacy";
import { Platform } from "react-native";
import { getFreeDiskBytes } from "./freeDiskSpace";

jest.mock("expo-file-system/legacy", () => ({
  getFreeDiskStorageAsync: jest.fn(),
}));
const mockFreeDisk = jest.mocked(getFreeDiskStorageAsync);

const PLAIN = 60_000_000_000;
const IMPORTANT_USAGE = 117_000_000_000;

describe("getFreeDiskBytes", () => {
  const originalOS = Platform.OS;
  const originalIsTV = Platform.isTV;

  beforeEach(() => {
    Object.defineProperty(Paths, "availableDiskSpace", {
      get: () => PLAIN,
      configurable: true,
    });
    mockFreeDisk.mockResolvedValue(IMPORTANT_USAGE);
  });

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: originalOS });
    Object.defineProperty(Platform, "isTV", { value: originalIsTV });
  });

  const on = (os: "ios" | "android", isTV = false) => {
    Object.defineProperty(Platform, "OS", { value: os });
    Object.defineProperty(Platform, "isTV", { value: isTV });
  };

  it("counts the space iOS frees on demand on an iPhone", async () => {
    on("ios");
    await expect(getFreeDiskBytes()).resolves.toBe(IMPORTANT_USAGE);
  });

  it("falls back to the plain value when iOS cannot tell", async () => {
    on("ios");
    mockFreeDisk.mockRejectedValue(new Error("Cannot determine disk capacity"));
    await expect(getFreeDiskBytes()).resolves.toBe(PLAIN);
  });

  it("keeps the plain value on tvOS and Android", async () => {
    on("ios", true);
    await expect(getFreeDiskBytes()).resolves.toBe(PLAIN);
    on("android");
    await expect(getFreeDiskBytes()).resolves.toBe(PLAIN);
  });
});
