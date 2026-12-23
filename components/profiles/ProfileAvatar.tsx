import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { getUserImageUrl } from "@/utils/jellyfin/image/getUserImageUrl";

/** Behind the initial of a profile with no picture: Apple's system gray. */
const PROFILE_AVATAR_FALLBACK = "#636366";

/**
 * A profile's round picture: the Jellyfin user image, or the first letter of
 * the name on the accent when the user has none. Ringed in the accent for the
 * profile signed in now.
 */
export const ProfileAvatar = ({
  serverUrl,
  userId,
  name,
  primaryImageTag,
  size,
  current = false,
  locked = false,
}: {
  serverUrl: string;
  userId: string;
  name: string;
  primaryImageTag?: string;
  size: number;
  current?: boolean;
  locked?: boolean;
}) => {
  const imageUrl = getUserImageUrl({
    serverAddress: serverUrl,
    userId,
    primaryImageTag,
    width: Math.round(size * 3),
  });
  const ring = current ? 3 : 0;

  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
          borderColor: Colors.primary,
          padding: ring ? 3 : 0,
        }}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={{ flex: 1, borderRadius: size / 2 }}
            contentFit='cover'
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View
            style={{
              flex: 1,
              borderRadius: size / 2,
              // A gray disc with a white initial, as Apple draws a contact
              // without a picture: the accent is white.
              backgroundColor: PROFILE_AVATAR_FALLBACK,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: size * 0.4, fontWeight: "700" }}>
              {name.trim().charAt(0).toUpperCase() || "?"}
            </Text>
          </View>
        )}
      </View>
      {locked && (
        <View
          className='absolute bottom-0 right-0 bg-neutral-800 rounded-full items-center justify-center'
          style={{ width: size * 0.3, height: size * 0.3 }}
        >
          <Ionicons name='lock-closed' size={size * 0.16} color='white' />
        </View>
      )}
    </View>
  );
};
