import { Ionicons } from "@expo/vector-icons";
import type { UserDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  type StyleProp,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ProfileAvatar } from "@/components/profiles/ProfileAvatar";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import useRouter from "@/hooks/useAppRouter";
import { useServerUsers } from "@/hooks/useServerUsers";
import { apiAtom } from "@/utils/atoms/api";
import { formatServerDate } from "@/utils/jellyfin/serverAdmin";

interface UserRowProps {
  user: UserDto;
  onPress: () => void;
  /** Set by the ListGroup around it: the line under the row. */
  style?: StyleProp<ViewStyle>;
}

const UserRow: React.FC<UserRowProps> = ({ user, onPress, style }) => {
  const { t, i18n } = useTranslation();
  const api = useAtomValue(apiAtom);
  const blocked = !!user.Policy?.IsDisabled;
  const details = [
    blocked && t("server_admin.blocked"),
    user.Policy?.IsAdministrator && t("server_admin.administrator"),
    user.LastActivityDate
      ? t("server_admin.last_active", {
          date: formatServerDate(user.LastActivityDate, i18n.language),
        })
      : t("server_admin.never_active"),
  ].filter(Boolean);

  return (
    <TouchableOpacity
      accessibilityRole='button'
      onPress={onPress}
      style={style}
      className='flex flex-row items-center bg-neutral-900 px-4 py-2'
    >
      <View className={blocked ? "opacity-40" : ""}>
        <ProfileAvatar
          serverUrl={api?.basePath ?? ""}
          userId={user.Id ?? ""}
          name={user.Name ?? ""}
          primaryImageTag={user.PrimaryImageTag ?? undefined}
          size={40}
        />
      </View>
      <View className='ml-3 flex-1'>
        <Text numberOfLines={1}>{user.Name}</Text>
        <Text className='text-[12px] mt-0.5 text-[#9899A1]'>
          {details.join(" · ")}
        </Text>
      </View>
      <Ionicons name='chevron-forward' size={18} color='#5A5960' />
    </TouchableOpacity>
  );
};

/** The server's users; a tap opens one, the last row adds one. */
export const ServerUsersPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: users, isError } = useServerUsers();

  if (!users)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={isError ? t("server_admin.users_unavailable") : undefined}
        />
      </ServerAdminScroll>
    );

  // The groups are direct children: the frame's gap cannot reach into a
  // fragment.
  return (
    <ServerAdminScroll>
      <ListGroup>
        <ListItem
          icon='person-add'
          title={t("server_admin.add_user")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/server/users/new")}
        />
      </ListGroup>
      <ListGroup>
        {users.map((user) => (
          <UserRow
            key={user.Id}
            user={user}
            onPress={() =>
              router.push(`/(auth)/(tabs)/(more)/server/users/${user.Id}`)
            }
          />
        ))}
      </ListGroup>
    </ServerAdminScroll>
  );
};
