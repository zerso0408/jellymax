import { Platform } from "react-native";

/**
 * Whether this build can keep media on the device. Not on web: a browser has
 * no background downloader and no file system to play from offline
 * (modules/background-downloader refuses there). TV has its own pages, which
 * offer no downloads in the first place.
 */
export const downloadsSupported = Platform.OS !== "web";
