import { Colors } from "@/constants/Colors";

export type StorageSize = { appSize: number; total: number; remaining: number };

/**
 * The legend under the bar, in sizes: the app's downloads, the rest of what is
 * used, and what is free. Shares of the whole disk read 0.00 % for any
 * download set on a large phone, and "Device" read as the app's own share.
 */
export const storageLegend = ({ appSize, total, remaining }: StorageSize) => [
  {
    key: "downloads",
    labelKey: "home.settings.storage.downloads_usage",
    bytes: appSize,
    color: Colors.primaryRGB,
  },
  {
    key: "other",
    labelKey: "home.settings.storage.other_usage",
    bytes: Math.max(0, total - remaining - appSize),
    color: Colors.primaryLightRGB,
  },
  {
    key: "free",
    labelKey: "home.settings.storage.free_space",
    bytes: Math.max(0, remaining),
    color: "rgba(255,255,255,0.15)",
  },
];
