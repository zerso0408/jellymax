import { Directory, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { BOOK_DOWNLOADS_DIR } from "@/constants/Books";
import { AUDIO_PERMANENT_DIR } from "@/constants/Music";
import { BackgroundDownloader } from "@/modules";
import { getAllDownloadedItems } from "./database";
import type { DownloadedItem } from "./types";

// iCloud backups exist on the iPhone and the iPad; tvOS keeps no downloads.
const isSupported = Platform.OS === "ios" && !Platform.isTV;

/**
 * Keeps what the app has downloaded out of the iCloud backup (upstream #1407).
 *
 * The native downloader excludes each download as it completes. This covers
 * the downloads from before that, and the files the app writes itself: the
 * trickplay images and the folders of downloaded books and music (a folder
 * excluded takes its contents with it). Cheap and idempotent, so it runs on
 * every launch.
 */
export function excludeDownloadsFromBackup(
  items: DownloadedItem[] = getAllDownloadedItems(),
): void {
  if (!isSupported) return;

  const paths = [
    ...items.flatMap((download) => [
      download.videoFilePath,
      download.trickPlayData?.path,
    ]),
    new Directory(Paths.document, BOOK_DOWNLOADS_DIR).uri,
    new Directory(Paths.document, AUDIO_PERMANENT_DIR).uri,
  ];

  for (const path of paths) {
    if (!path) continue;
    try {
      BackgroundDownloader.excludeFromBackup(path);
    } catch (error) {
      console.warn("[Downloads] Could not exclude from the backup:", error);
    }
  }
}
