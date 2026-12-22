import type { AxiosRequestConfig } from "axios";
import { isTauri } from "@/utils/desktop/tauri";

// Loaded with the first request: a browser tab never needs it.
const nativeFetch = async (input: string, init?: RequestInit) => {
  const plugin = await import("@tauri-apps/plugin-http");
  return plugin.fetch(input, init);
};

/**
 * Axios options that send a request from the desktop app itself instead of its
 * page; none in a browser tab or on a phone. A page may read another server's
 * answer only when that server allows it (CORS), which Seerr and Streamystats
 * do not, so every call to them failed. The app has no such rule, and it keeps
 * their cookies as iOS and Android do: Seerr's session is one.
 *
 * `send` is for specs, where the plugin cannot be loaded.
 */
export const nativeHttp = (send = nativeFetch): AxiosRequestConfig =>
  isTauri()
    ? {
        adapter: "fetch",
        // No Request: axios then hands over the plain URL and headers, where a
        // Request would already have dropped the ones a page may not set.
        env: {
          fetch: send,
          Request: null,
        } as unknown as AxiosRequestConfig["env"],
      }
    : {};
