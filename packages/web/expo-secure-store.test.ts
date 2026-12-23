import { storage } from "@/utils/mmkv";
import { credentialKey } from "@/utils/secureCredentials";
import * as SecureStore from "./expo-secure-store";

const onDisk = () =>
  storage
    .getAllKeys()
    .map((key) => storage.getString(key))
    .join();

const ACCOUNT = credentialKey("http://jellyfin.test", "kid");

afterEach(() => storage.clearAll());

test("keeps a saved profile across a reload, until it is removed", async () => {
  await SecureStore.setItemAsync(ACCOUNT, "profile");
  expect(onDisk()).toContain("profile");
  expect(await SecureStore.getItemAsync(ACCOUNT)).toBe("profile");

  await SecureStore.deleteItemAsync(ACCOUNT);
  expect(await SecureStore.getItemAsync(ACCOUNT)).toBeNull();
  expect(onDisk()).not.toContain("profile");
});

test("never writes another secret to the page's storage", async () => {
  await SecureStore.setItemAsync("seerr_password", "hunter2");
  expect(await SecureStore.getItemAsync("seerr_password")).toBe("hunter2");
  expect(onDisk()).not.toContain("hunter2");

  await SecureStore.deleteItemAsync("seerr_password");
  expect(await SecureStore.getItemAsync("seerr_password")).toBeNull();
  expect(() => SecureStore.setItem("header", "secret")).toThrow();
});
