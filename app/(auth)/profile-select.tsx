import { Platform } from "react-native";
import { ProfilePicker } from "@/components/profiles/ProfilePicker";

const TVProfilePicker = Platform.isTV
  ? require("@/components/profiles/TVProfilePicker").TVProfilePicker
  : null;

// Opened over the home as the app launches (hooks/useStartProfile.ts), from
// the phone's home header, and from the TV settings.
export default function ProfileSelectScreen() {
  if (TVProfilePicker) return <TVProfilePicker />;
  return <ProfilePicker modal />;
}
