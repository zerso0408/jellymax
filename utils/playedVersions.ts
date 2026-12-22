import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  PLAYED_VERSIONS_MAX_ITEMS,
  PLAYED_VERSIONS_STORAGE_KEY,
} from "@/constants/VersionChoice";
import { isPlainObject } from "@/utils/errors";
import { storage } from "@/utils/mmkv";

/**
 * The version each item was last played in on this device. Before Jellyfin 12
 * the server keeps one resume point for all versions and does not say which of
 * them it came from.
 */
type PlayedVersions = Record<string, string>;

const readAll = (): PlayedVersions => {
  try {
    const stored: unknown = JSON.parse(
      storage.getString(PLAYED_VERSIONS_STORAGE_KEY) ?? "{}",
    );
    return isPlainObject(stored) ? (stored as PlayedVersions) : {};
  } catch {
    // Unreadable, the version is chosen as for an item never played.
    return {};
  }
};

export const getPlayedVersion = (itemId: string): string | undefined =>
  readAll()[itemId];

/** Remembers the version an item streams in, when it has several. */
export const rememberStreamedVersion = (
  item: BaseItemDto,
  mediaSourceId: string | null | undefined,
): void => {
  if (item.Id && mediaSourceId && (item.MediaSources?.length ?? 0) > 1) {
    rememberPlayedVersion(item.Id, mediaSourceId);
  }
};

export const rememberPlayedVersion = (
  itemId: string,
  mediaSourceId: string,
): void => {
  const { [itemId]: _previous, ...others } = readAll();
  // Object keys keep the order they were added in: the last played goes last.
  const entries = [...Object.entries(others), [itemId, mediaSourceId]];
  storage.set(
    PLAYED_VERSIONS_STORAGE_KEY,
    JSON.stringify(
      Object.fromEntries(entries.slice(-PLAYED_VERSIONS_MAX_ITEMS)),
    ),
  );
};
