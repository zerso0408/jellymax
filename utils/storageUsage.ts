/** The device's volume as the downloads page draws it, each share 0 to 1. */
export type StorageShares = {
  downloads: number;
  other: number;
  free: number;
};

/**
 * Splits the volume into what the app's downloads hold, what everything else
 * holds, and what is free. Figures that do not add up, as a volume read while
 * a download writes can give, are clamped so the bar never overflows.
 */
export const storageShares = ({
  total,
  remaining,
  downloads,
}: {
  total: number;
  remaining: number;
  downloads: number;
}): StorageShares | null => {
  if (!(total > 0)) return null;
  const free = Math.min(Math.max(remaining, 0), total) / total;
  const ours = Math.min(Math.max(downloads, 0) / total, 1 - free);
  return { downloads: ours, other: Math.max(1 - free - ours, 0), free };
};
