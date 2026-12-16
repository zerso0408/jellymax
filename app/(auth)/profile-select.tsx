import { ProfilePicker } from "@/components/profiles/ProfilePicker";

// Opened over the home: as the app launches (hooks/useStartProfile.ts) and
// from the home header (components/profiles/ProfileHeaderButton.tsx).
export default function ProfileSelectScreen() {
  return <ProfilePicker modal />;
}
