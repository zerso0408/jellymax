import { Ionicons } from "@expo/vector-icons";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { ProfileAvatar } from "@/components/profiles/ProfileAvatar";
import useRouter from "@/hooks/useAppRouter";
import { useKidsMode } from "@/hooks/useKidsMode";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";

/** The server's host, without the scheme: what a person recognises their server by. */
export const serverHost = (basePath: string): string =>
  basePath.replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "");

/**
 * Who is signed in, and where, as the card at the top of the iPhone's settings: a large
 * picture, the name and the server. A tap switches profiles.
 */
export const ProfileHeaderCard: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAtomValue(userAtom);
  const api = useAtomValue(apiAtom);
  const kidsMode = useKidsMode();
  if (!user?.Id || !api?.basePath) return null;

  return (
    <TouchableOpacity
      testID='profile-header'
      accessibilityRole='button'
      accessibilityHint={t("profiles.switch")}
      onPress={() => router.push("/(auth)/(tabs)/(more)/profiles")}
      className='flex flex-row items-center rounded-xl bg-neutral-900 p-4'
    >
      <ProfileAvatar
        serverUrl={api.basePath}
        userId={user.Id}
        name={user.Name ?? ""}
        primaryImageTag={user.PrimaryImageTag ?? undefined}
        size={60}
      />
      <View className='ml-4 flex-1'>
        <Text className='text-xl font-semibold' numberOfLines={1}>
          {user.Name}
        </Text>
        <Text className='text-sm text-neutral-400' numberOfLines={1}>
          {serverHost(api.basePath)}
        </Text>
        <Text className='text-sm text-neutral-400' numberOfLines={1}>
          {kidsMode
            ? `${t("profiles.kids_mode")} · ${t("profiles.switch")}`
            : t("profiles.switch")}
        </Text>
      </View>
      <Ionicons name='chevron-forward' size={18} color='#5A5960' />
    </TouchableOpacity>
  );
};
