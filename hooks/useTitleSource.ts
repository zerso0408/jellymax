import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import type { TitleSource } from "@/utils/library/localFilters";

/** Where a list of titles is asked for; null while nobody is signed in. */
export const useTitleSource = (): TitleSource | null => {
  const api = useAtomValue(apiAtom);
  const userId = useAtomValue(userAtom)?.Id;
  const queryClient = useQueryClient();
  return useMemo(
    () => (api && userId ? { api, queryClient, userId } : null),
    [api, queryClient, userId],
  );
};
