import { Paths } from "expo-file-system";
import { getFreeDiskStorageAsync } from "expo-file-system/legacy";
import { Platform } from "react-native";

/**
 * The space left for downloads on the volume that holds Documents, in bytes.
 *
 * `Paths.availableDiskSpace` reads `systemFreeSize` on iOS, which leaves out
 * what iOS frees on demand (purgeable caches, offloaded photos): on a phone
 * with 117 GB free it answered about 60 GB. The legacy call reads
 * `volumeAvailableCapacityForImportantUsage`, the figure the Settings app
 * shows, which counts that space as free for a download the user asked for.
 * tvOS has no such key and Android has no purgeable share, so both keep the
 * plain value.
 */
export async function getFreeDiskBytes(): Promise<number> {
  if (Platform.OS === "ios" && !Platform.isTV) {
    try {
      const bytes = await getFreeDiskStorageAsync();
      if (Number.isFinite(bytes) && bytes > 0) return bytes;
    } catch {
      // Falls through to the plain value below.
    }
  }
  return Paths.availableDiskSpace;
}
