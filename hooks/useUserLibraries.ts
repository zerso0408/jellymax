import { getUserViewApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useSettings } from "@/utils/atoms/settings";

/** The user's libraries, without the ones hidden in the settings. */
export const useUserLibraries = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();

  // Shared with TV and Home: one answer for every screen.
  const { data: userViews, isLoading } = useQuery({
    queryKey: ["user-views", user?.Id],
    queryFn: async () =>
      (await getUserViewApi(api!).getUserViews({ userId: user?.Id })).data
        .Items ?? [],
    staleTime: 60 * 1000,
    enabled: !!api && !!user?.Id,
  });

  const libraries = useMemo(
    () =>
      (userViews ?? []).filter(
        (library) => !settings?.hiddenLibraries?.includes(library.Id!),
      ),
    [userViews, settings?.hiddenLibraries],
  );

  return { libraries, isLoading };
};
