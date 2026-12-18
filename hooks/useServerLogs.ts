import { getSystemApi } from "@jellyfin/sdk/lib/utils/api/system-api";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ACTIVITY_PAGE_SIZE } from "@/constants/ServerAdmin";
import { useAdminApi } from "@/hooks/useServerAdmin";
import { parseServerLog } from "@/utils/jellyfin/serverLog";

/** The server's activity log, newest first, a page at a time. */
export const useActivityLog = () => {
  const { api, enabled } = useAdminApi();
  return useInfiniteQuery({
    queryKey: ["server-admin", "activity", api?.basePath],
    queryFn: async ({ pageParam }) => {
      const { data } = await getSystemApi(api!).getLogEntries({
        startIndex: pageParam,
        limit: ACTIVITY_PAGE_SIZE,
      });
      return data.Items ?? [];
    },
    initialPageParam: 0,
    getNextPageParam: (page, pages) =>
      page.length < ACTIVITY_PAGE_SIZE
        ? undefined
        : pages.length * ACTIVITY_PAGE_SIZE,
    // Something logged between two pages moves the rest down by one, and the
    // last entry of a page comes again on the next.
    select: ({ pages }) => [
      ...new Map(pages.flat().map((entry) => [entry.Id, entry])).values(),
    ],
    enabled,
    gcTime: 0,
  });
};

/** The server's log files, the last written first. */
export const useServerLogFiles = () => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: ["server-admin", "log-files", api?.basePath],
    queryFn: async () => {
      const { data } = await getSystemApi(api!).getServerLogs();
      return Array.isArray(data) ? data : [];
    },
    enabled,
  });
};

/** A log file's entries, newest first. `open` is false for one too large. */
export const useServerLog = (name: string, open: boolean) => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: ["server-admin", "log", api?.basePath, name],
    queryFn: async () => {
      const { data } = await getSystemApi(api!).getLogFile(
        { name },
        // The text as it is: axios would try to read it as JSON.
        { responseType: "text", transformResponse: [(body) => body] },
      );
      return parseServerLog(String(data ?? ""));
    },
    enabled: enabled && open,
    // Megabytes nobody needs once the page is closed.
    gcTime: 0,
  });
};
