import { storage } from "@/utils/mmkv";

/**
 * Stands in for expo-secure-store in the browser and the desktop app, where
 * the package has no store and every call throws: no profile could be saved.
 *
 * A page has no keychain. The saved profiles go to the page's own storage,
 * where the token of the session running now is kept as well. Nothing else
 * does: a Seerr password is worth more than a token the server can end, so it
 * lasts until the page is closed, and custom header values are turned down.
 */
const ACCOUNT_KEY = /^credential_/;
const STORAGE_PREFIX = "webSecureStore.";

const untilClosed = new Map<string, string>();

export const AFTER_FIRST_UNLOCK = 0;

export const getItem = (key: string): string | null =>
  (ACCOUNT_KEY.test(key)
    ? storage.getString(STORAGE_PREFIX + key)
    : untilClosed.get(key)) ?? null;

/** Only the custom header values are written with this one. */
export const setItem = (_key: string, _value: string): void => {
  throw new Error("The browser has no safe place for this value");
};

export const getItemAsync = async (key: string): Promise<string | null> =>
  getItem(key);

export const setItemAsync = async (
  key: string,
  value: string,
): Promise<void> => {
  if (ACCOUNT_KEY.test(key)) storage.set(STORAGE_PREFIX + key, value);
  else untilClosed.set(key, value);
};

export const deleteItemAsync = async (key: string): Promise<void> => {
  untilClosed.delete(key);
  storage.remove(STORAGE_PREFIX + key);
};
