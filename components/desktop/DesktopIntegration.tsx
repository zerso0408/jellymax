import { useEffect } from "react";
import useRouter from "@/hooks/useAppRouter";
import { opensInBrowser, routeOfAppLink } from "@/utils/desktop/appLinks";
import { installWindowChrome } from "@/utils/desktop/windowChrome";

/**
 * What the desktop app's window does differently from a browser tab:
 *
 * - A link the app opens (a trailer, a Seerr page, a mail) goes to the
 *   system's browser. In the window it would replace the app, with no way
 *   back.
 * - A `jellymax://` link, started with the app or handed to the running one
 *   (single instance), opens its route, as on the phones.
 * - On Windows the page's top strip is the title bar.
 *
 * Rendered in the desktop app only (`isTauri()`, app/_layout.tsx).
 */
export const DesktopIntegration = () => {
  const router = useRouter();

  useEffect(installWindowChrome, []);

  useEffect(() => {
    const open = window.open.bind(window);
    window.open = (url, target, features) => {
      if (opensInBrowser(url)) {
        void import("@tauri-apps/plugin-opener").then(({ openUrl }) =>
          openUrl(String(url)),
        );
        return null;
      }
      return open(url, target, features);
    };
    return () => {
      window.open = open;
    };
  }, []);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    const go = (urls: string[] | null) => {
      for (const url of urls ?? []) {
        const route = routeOfAppLink(url);
        if (route) router.push(route as never);
      }
    };
    void import("@tauri-apps/plugin-deep-link").then(
      async ({ getCurrent, onOpenUrl }) => {
        go(await getCurrent().catch(() => null));
        const unlisten = await onOpenUrl(go);
        if (cancelled) unlisten();
        else stop = unlisten;
      },
    );
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [router]);

  return null;
};
