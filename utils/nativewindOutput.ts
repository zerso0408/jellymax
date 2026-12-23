import { NativeWindStyleSheet } from "nativewind";
import { Platform } from "react-native";

// NativeWind 2 picks CSS output on web as soon as StyleSheet.create returns
// objects (current react-native-web) and then expects a prebuilt Tailwind
// stylesheet, which the Metro web build does not have: every className would
// render unstyled. Compute the styles at runtime, as on the phones.
if (Platform.OS === "web") {
  NativeWindStyleSheet.setOutput({ default: "native" });
}
