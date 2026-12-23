import { Alert, Platform } from "react-native";
import { showWebAlert } from "@/components/common/WebAlert";

// react-native-web's Alert.alert does nothing. Every module imports the same
// Alert, so pointing its method at our dialog answers all of them; the dialog
// itself is WebAlertHost, in the root layout.
if (Platform.OS === "web") {
  Alert.alert = showWebAlert;
}
