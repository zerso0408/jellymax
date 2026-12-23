import * as Application from "expo-application";
import { Directory, Paths } from "expo-file-system";
import { atom, useAtom, useAtomValue } from "jotai";
import { selectAtom } from "jotai/utils";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";
import { Platform } from "react-native";
import { useHaptic } from "@/hooks/useHaptic";
import { effectiveSettingsAtom } from "@/utils/atoms/settings";
import { excludeDownloadsFromBackup } from "./Downloads/backupExclusion";
import {
  getAllDownloadedItems,
  getDownloadedItemById,
  getDownloadsDatabase,
  updateDownloadedItem,
} from "./Downloads/database";
import { getDownloadedItemSize } from "./Downloads/fileOperations";
import { useDownloadEventHandlers } from "./Downloads/hooks/useDownloadEventHandlers";
import { useDownloadedItems } from "./Downloads/hooks/useDownloadedItems";
import { useDownloadOperations } from "./Downloads/hooks/useDownloadOperations";
import { useDownloadReconciliation } from "./Downloads/hooks/useDownloadReconciliation";
import { useNextEpisodesDownloads } from "./Downloads/hooks/useNextEpisodesDownloads";
import { setDownloadLiveActivityEnabled } from "./Downloads/liveActivity";
import type { JobStatus } from "./Downloads/types";
import { apiAtom } from "./JellyfinProvider";

export const processesAtom = atom<JobStatus[]>([]);
export const downloadsRefreshAtom = atom<number>(0);

const DownloadContext = createContext<ReturnType<
  typeof useDownloadProvider
> | null>(null);

// One setting rather than all: the context's value is new on every render, and
// every page follows it.
const liveActivityEnabledAtom = selectAtom(
  effectiveSettingsAtom,
  (settings) => settings.showDownloadLiveActivity ?? true,
);

function useDownloadProvider() {
  const [api] = useAtom(apiAtom);
  const [processes, setProcesses] = useAtom<JobStatus[]>(processesAtom);
  const [refreshKey, setRefreshKey] = useAtom(downloadsRefreshAtom);
  const successHapticFeedback = useHaptic("success");

  // Native owns the Live Activity, so the preference has to be pushed across rather than read at
  // the point of use — the URLSession delegate runs when JS does not.
  const liveActivityEnabled = useAtomValue(liveActivityEnabledAtom);
  useEffect(() => {
    setDownloadLiveActivityEnabled(liveActivityEnabled);
  }, [liveActivityEnabled]);

  // Downloads from before completed ones were excluded natively, and the
  // files the app writes itself, leave the iCloud backup (upstream #1407).
  useEffect(() => {
    excludeDownloadsFromBackup();
  }, []);

  const downloadedItems = useDownloadedItems(refreshKey);

  // Trigger refresh of download lists
  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, [setRefreshKey]);

  const authHeader = useMemo(() => {
    return api?.accessToken;
  }, [api]);

  const APP_CACHE_DOWNLOAD_DIRECTORY = new Directory(
    Paths.cache,
    `${Application.applicationId}/Downloads/`,
  );

  const updateProcess = useCallback(
    (
      processId: string,
      updater:
        | Partial<JobStatus>
        | ((current: JobStatus) => Partial<JobStatus>),
    ) => {
      setProcesses((prev) => {
        const processIndex = prev.findIndex((p) => p.id === processId);
        if (processIndex === -1) return prev;

        const currentProcess = prev[processIndex];
        if (!currentProcess) return prev;

        const newStatus =
          typeof updater === "function" ? updater(currentProcess) : updater;

        // Create new array with updated process
        const newProcesses = [...prev];
        newProcesses[processIndex] = {
          ...currentProcess,
          ...newStatus,
        };

        return newProcesses;
      });
    },
    [setProcesses],
  );

  const removeProcess = useCallback(
    (id: string) => {
      // Use setTimeout to defer removal and avoid race conditions during rendering
      setTimeout(() => {
        setProcesses((prev) => prev.filter((process) => process.id !== id));
      }, 0);
    },
    [setProcesses],
  );

  // Set up download event handlers
  useDownloadEventHandlers({
    processes,
    updateProcess,
    removeProcess,
    onSuccess: successHapticFeedback,
    onDataChange: triggerRefresh,
  });

  // Settle downloads left over from a previous app session (finished while JS was dead,
  // still transferring natively, or queued and lost with the process).
  useDownloadReconciliation({
    setProcesses,
    onDataChange: triggerRefresh,
  });

  // Get download operation functions
  const {
    startBackgroundDownload,
    cancelDownload,
    pauseDownload,
    resumeDownload,
    deleteFile,
    deleteItems,
    deleteAllFiles,
    deleteFileByType,
    appSizeUsage,
  } = useDownloadOperations({
    processes,
    setProcesses,
    removeProcess,
    api,
    authHeader,
    onDataChange: triggerRefresh,
  });

  // Series rules: "keep the next episodes downloaded".
  const { runNextEpisodesCheck } = useNextEpisodesDownloads({
    api,
    processes,
    startBackgroundDownload,
    onDataChange: triggerRefresh,
  });

  return {
    processes,
    startBackgroundDownload,
    runNextEpisodesCheck,
    downloadedItems, // Reactive value that auto-updates
    refreshKey,
    getDownloadedItems: getAllDownloadedItems, // Keep for backward compatibility
    getDownloadsDatabase,
    deleteAllFiles,
    deleteFile,
    deleteItems,
    deleteFileByType,
    removeProcess,
    cancelDownload,
    pauseDownload,
    resumeDownload,
    getDownloadedItemSize,
    getDownloadedItemById,
    updateDownloadedItem,
    triggerRefresh,
    APP_CACHE_DOWNLOAD_DIRECTORY: APP_CACHE_DOWNLOAD_DIRECTORY.uri,
    appSizeUsage,
    // Deprecated/not implemented in simple version
    startDownload: async () => {},
    cleanCacheDirectory: async () => {},
    dumpDownloadDiagnostics: async () => "",
  };
}

export function useDownload() {
  const context = useContext(DownloadContext);

  if (Platform.isTV) {
    return {
      processes: [],
      startBackgroundDownload: async () => {},
      runNextEpisodesCheck: async () => {},
      downloadedItems: [],
      refreshKey: 0,
      getDownloadedItems: () => [],
      getDownloadsDatabase: () => ({ movies: {}, series: {}, other: {} }),
      deleteAllFiles: async () => {},
      deleteFile: async () => {},
      deleteItems: async () => {},
      deleteFileByType: async () => {},
      removeProcess: () => {},
      cancelDownload: async () => {},
      pauseDownload: async () => {},
      resumeDownload: async () => {},
      triggerRefresh: () => {},
      startDownload: async () => {},
      getDownloadedItemSize: () => 0,
      getDownloadedItemById: () => undefined,
      updateDownloadedItem: () => {},
      APP_CACHE_DOWNLOAD_DIRECTORY: "",
      cleanCacheDirectory: async () => {},
      appSizeUsage: async () => ({ total: 0, remaining: 0, appSize: 0 }),
      dumpDownloadDiagnostics: async () => "",
    };
  }

  if (context === null) {
    throw new Error("useDownload must be used within a DownloadProvider");
  }

  return context;
}

export function DownloadProvider({ children }: { children: React.ReactNode }) {
  const downloadUtils = useDownloadProvider();

  return (
    <DownloadContext.Provider value={downloadUtils}>
      {children}
    </DownloadContext.Provider>
  );
}
