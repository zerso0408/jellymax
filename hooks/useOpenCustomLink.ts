import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform } from "react-native";
import { toast } from "sonner-native";
import { openCustomLink } from "@/utils/customLinks";

const WebBrowser = !Platform.isTV ? require("expo-web-browser") : null;

/** Opens one of the server's custom links, and says so when nothing can. */
export const useOpenCustomLink = () => {
  const { t } = useTranslation();
  return useCallback(
    async (url: unknown) => {
      const opened = await openCustomLink(url, {
        browser: (address) => WebBrowser.openBrowserAsync(address),
        system: (address) => Linking.openURL(address),
      });
      // A tap that does nothing reads as a broken app, when it is the address
      // the admin entered that nothing can open.
      if (!opened) toast.error(t("custom_links.could_not_open_link"));
    },
    [t],
  );
};
