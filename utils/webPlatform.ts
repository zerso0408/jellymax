import { Platform } from "react-native";

/**
 * react-native-web has no Platform.isTV. A query with
 * `enabled: Platform.isTV && ...` was then enabled in the browser, since React
 * Query reads undefined as yes: the TV's Seerr search ran at every start, with
 * nothing to look for.
 */
export const defineWebIsTV = (platform: { isTV?: boolean }) => {
  if (platform.isTV === undefined) platform.isTV = false;
};

if (Platform.OS === "web") defineWebIsTV(Platform as { isTV?: boolean });
