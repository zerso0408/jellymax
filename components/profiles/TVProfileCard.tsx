import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import type { Profile } from "@/utils/profiles";
import { scaleSize } from "@/utils/scaleSize";
import { ProfileAvatar } from "./ProfileAvatar";

const AVATAR_SIZE = scaleSize(120);

/**
 * Who is watching, at the head of the TV settings: the profile's picture,
 * its name, the server and whether switching to it asks for a PIN.
 */
export const TVProfileCard: React.FC<{
  serverUrl: string;
  serverName?: string;
  profile: Profile;
  /** What switching to it asks for, in words. */
  securityLabel: string;
}> = ({ serverUrl, serverName, profile, securityLabel }) => {
  const typography = useScaledTVTypography();
  const locked = profile.security !== "none";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: scaleSize(32),
        padding: scaleSize(28),
        marginTop: scaleSize(24),
        borderRadius: scaleSize(24),
        backgroundColor: "rgba(255,255,255,0.06)",
      }}
    >
      <ProfileAvatar
        serverUrl={serverUrl}
        userId={profile.userId}
        name={profile.name}
        primaryImageTag={profile.primaryImageTag}
        size={AVATAR_SIZE}
        locked={locked}
      />
      <View style={{ flex: 1, gap: scaleSize(6) }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: typography.heading,
            fontWeight: "bold",
            color: "#FFFFFF",
          }}
        >
          {profile.name}
        </Text>
        <Text
          numberOfLines={1}
          style={{ fontSize: typography.callout, color: "#A3A3A3" }}
        >
          {serverName ? `${serverName} · ${serverUrl}` : serverUrl}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: scaleSize(8),
            marginTop: scaleSize(4),
          }}
        >
          <Ionicons
            name={locked ? "lock-closed" : "lock-open-outline"}
            size={scaleSize(22)}
            color='#A3A3A3'
          />
          <Text style={{ fontSize: typography.callout, color: "#A3A3A3" }}>
            {securityLabel}
          </Text>
        </View>
      </View>
    </View>
  );
};
