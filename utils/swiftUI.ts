import { Platform } from "react-native";

/**
 * Where @expo/ui's SwiftUI views exist: iPhone, iPad and the Mac. Not tvOS,
 * whose builds have no ExpoUI module, and not web, where loading
 * `@expo/ui/swift-ui` throws at once (requireNativeViewManager is
 * unavailable there) and takes the route that imported it down. Require
 * `@expo/ui/swift-ui` and its modifiers only behind this.
 */
export const hasSwiftUI = Platform.OS === "ios" && !Platform.isTV;
