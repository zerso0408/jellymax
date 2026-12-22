/**
 * Path under which the dev server passes a browser tab's requests on to another
 * server: `<prefix>/https/host:port/path`. The app builds the address
 * (utils/desktop/nativeHttp.ts), scripts/devProxy.ts answers it.
 */
export const DEV_PROXY_PREFIX = "/_dev-proxy";
