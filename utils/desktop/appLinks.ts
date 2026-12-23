import { redirectSystemPath } from "@/utils/nativeIntent";

/**
 * The route a `jellymax://` link opens in the desktop app, as the phones'
 * system hands such a link to Expo Router: the host and path are the route,
 * the query stays. Null for a link of another scheme, or one the app
 * leaves where it is.
 */
export const routeOfAppLink = (url: string): string | null => {
  const match = /^jellymax:\/\/(.*)$/i.exec(url.trim());
  if (!match) return null;
  return redirectSystemPath({ path: `/${match[1]}`, initial: false });
};

/** Whether a URL belongs in the system's browser rather than the app's window. */
export const opensInBrowser = (url: string | URL | undefined): boolean => {
  if (!url) return false;
  try {
    const { protocol } = new URL(String(url));
    return (
      protocol === "http:" || protocol === "https:" || protocol === "mailto:"
    );
  } catch {
    return false;
  }
};
