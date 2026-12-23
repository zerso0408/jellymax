import type { AxiosRequestConfig } from "axios";
import { Platform } from "react-native";
import { DEV_PROXY_PREFIX } from "@/constants/DevProxy";
import { isTauri } from "@/utils/desktop/tauri";

// Loaded with the first request: a browser tab never needs it.
const nativeFetch = async (input: string, init?: RequestInit) => {
  const plugin = await import("@tauri-apps/plugin-http");
  return plugin.fetch(input, init);
};

/** The browser's own fetch, by way of the dev server (scripts/devProxy.ts). */
const devProxyFetch = (input: string, init?: RequestInit) => {
  const { protocol, host, pathname, search } = new URL(input);
  return fetch(
    `${DEV_PROXY_PREFIX}/${protocol.slice(0, -1)}/${host}${pathname}${search}`,
    init,
  );
};

const sendThrough = (
  send: (input: string, init?: RequestInit) => Promise<Response>,
): AxiosRequestConfig => ({
  adapter: "fetch",
  // No Request: axios then hands over the plain URL and headers, where a
  // Request would already have dropped the ones a page may not set.
  env: {
    fetch: send,
    Request: null,
  } as unknown as AxiosRequestConfig["env"],
});

/**
 * Axios options that send a request from the desktop app itself instead of its
 * page; none on a phone. A page may read another server's
 * answer only when that server allows it (CORS), which Seerr and Streamystats
 * do not, so every call to them failed. The app has no such rule, and it keeps
 * their cookies as iOS and Android do: Seerr's session is one.
 *
 * A browser tab has the dev server do the same. One that runs a finished web
 * build has nobody to ask, and still cannot reach them.
 *
 * `send` is for specs, where the plugin cannot be loaded.
 */
export const nativeHttp = (send = nativeFetch): AxiosRequestConfig => {
  if (isTauri()) return sendThrough(send);
  return __DEV__ && Platform.OS === "web" ? sendThrough(devProxyFetch) : {};
};
