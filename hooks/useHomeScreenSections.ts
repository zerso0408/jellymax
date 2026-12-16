import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { HomeSection } from "@/utils/atoms/settings";
import {
  fetchHomeScreenSections,
  pluginLanguage,
} from "@/utils/homeScreenSections";
import { getAcceptLanguage } from "@/utils/jellyfin/acceptLanguage";
import { retryPluginRead } from "@/utils/pluginReads";

/**
 * The home rows Home Screen Sections keeps for the signed in user.
 *
 * `sections` is undefined while the first answer is out, null when the server
 * has no such plugin (the home keeps the rows it had before), and the rows
 * otherwise. Under the persisted `home` family, so a restart shows the last
 * rows at once while they are asked again.
 */
export const useHomeScreenSections = (): {
  sections: HomeSection[] | null | undefined;
  refetch: () => Promise<unknown>;
} => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  // Read for the re-render: the key has to follow a language change.
  const { i18n } = useTranslation();
  const language = pluginLanguage(getAcceptLanguage() ?? i18n.language);

  const query = useQuery({
    queryKey: ["home", "homeScreenSections", api?.basePath, user?.Id, language],
    queryFn: () => fetchHomeScreenSections(api!, user!.Id!, language),
    enabled: !!api && !!user?.Id,
    retry: retryPluginRead,
  });

  // Rows already read (persisted ones included) are kept through a failed
  // refresh. Without any, only a read under way is waited for: a failed one,
  // one paused offline or one not asked at all is no plugin to the home, which
  // falls back rather than stays empty.
  const sections =
    query.data !== undefined
      ? query.data
      : query.fetchStatus === "fetching"
        ? undefined
        : null;

  return { sections, refetch: query.refetch };
};
