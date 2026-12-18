import { Ionicons } from "@expo/vector-icons";
import { useAtomValue } from "jotai";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/common/Input";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { ProfileAvatar } from "@/components/profiles/ProfileAvatar";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import useRouter from "@/hooks/useAppRouter";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import {
  useRatingLimits,
  useServerLibraries,
  useServerUsers,
  useUserAdmin,
} from "@/hooks/useServerUsers";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import {
  canOpenLibrary,
  formatServerDate,
  withLibrary,
} from "@/utils/jellyfin/serverAdmin";

const Hint: React.FC<{ children: string }> = ({ children }) => (
  <Text className='text-xs text-neutral-500'>{children}</Text>
);

/**
 * One user of the server: what they may do and open, their password, and
 * deleting them. On their own page administrators cannot lock themselves out:
 * no block, no giving up the rights, no deletion. Their password is not there
 * either, the server wants the old one for that.
 */
export const ServerUserPage: React.FC<{ userId: string }> = ({ userId }) => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const confirm = useConfirmDelete();
  const api = useAtomValue(apiAtom);
  const isSelf = useAtomValue(userAtom)?.Id === userId;
  const { data: users, isError } = useServerUsers();
  const { data: libraries } = useServerLibraries();
  const { data: limits } = useRatingLimits();
  const { updatePolicy, setPassword, deleteUser } = useUserAdmin();
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const user = users?.find(({ Id }) => Id === userId);
  const policy = user?.Policy;
  const name = user?.Name ?? "";
  const maxRating = policy?.MaxParentalRating ?? null;
  const maxSubRating = policy?.MaxParentalSubRating ?? null;

  const ratingOptions = useMemo(
    () => [
      {
        options: [
          {
            type: "radio" as const,
            label: t("server_admin.no_limit"),
            value: "none",
            selected: maxRating === null,
            onPress: () =>
              void updatePolicy(userId, () => ({
                MaxParentalRating: null,
                MaxParentalSubRating: null,
              })),
          },
          ...(limits ?? []).map(({ label, score, subScore }) => ({
            type: "radio" as const,
            label,
            value: `${score}:${subScore}`,
            selected: score === maxRating && subScore === maxSubRating,
            onPress: () =>
              void updatePolicy(userId, () => ({
                MaxParentalRating: score,
                MaxParentalSubRating: subScore,
              })),
          })),
        ],
      },
    ],
    [limits, maxRating, maxSubRating, t, updatePolicy, userId],
  );

  if (!user || !policy)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={
            isError || users ? t("server_admin.users_unavailable") : undefined
          }
        />
      </ServerAdminScroll>
    );

  const ratingLabel =
    ratingOptions[0].options.find(({ selected }) => selected)?.label ??
    // A limit set by hand, between two ratings the server knows.
    String(maxRating);

  const setAdministrator = (value: boolean) => {
    const save = () =>
      void updatePolicy(userId, () => ({ IsAdministrator: value }));
    if (!value) save();
    else
      confirm({
        title: t("server_admin.make_admin_confirm", { name }),
        message: t("server_admin.administrator_desc"),
        confirmLabel: t("server_admin.make_admin"),
        onConfirm: save,
      });
  };

  const savePassword = async () => {
    setBusy(true);
    if (await setPassword(userId, newPassword)) setNewPassword("");
    setBusy(false);
  };

  const confirmDeletion = () =>
    confirm({
      title: t("server_admin.delete_user_confirm", { name }),
      message: t("server_admin.delete_user_confirm_desc"),
      confirmLabel: t("server_admin.delete_user"),
      onConfirm: async () => {
        if (await deleteUser(userId)) router.back();
      },
    });

  return (
    <ServerAdminScroll>
      <View className='flex flex-row items-center rounded-xl bg-neutral-900 p-4'>
        <ProfileAvatar
          serverUrl={api?.basePath ?? ""}
          userId={userId}
          name={name}
          primaryImageTag={user.PrimaryImageTag ?? undefined}
          size={60}
        />
        <View className='ml-4 flex-1'>
          <Text className='text-xl font-semibold' numberOfLines={1}>
            {name}
          </Text>
          <Text className='text-sm text-neutral-400'>
            {user.LastActivityDate
              ? t("server_admin.last_active", {
                  date: formatServerDate(user.LastActivityDate, i18n.language),
                })
              : t("server_admin.never_active")}
          </Text>
          {isSelf && (
            <Text className='text-sm text-neutral-400'>
              {t("server_admin.this_is_you")}
            </Text>
          )}
        </View>
      </View>

      {!isSelf && (
        <ListGroup
          title={t("server_admin.rights")}
          description={<Hint>{t("server_admin.block_user_desc")}</Hint>}
        >
          <ListItem title={t("server_admin.administrator")}>
            <SettingSwitch
              accessibilityLabel={t("server_admin.administrator")}
              value={!!policy.IsAdministrator}
              onValueChange={setAdministrator}
            />
          </ListItem>
          <ListItem
            title={t("server_admin.block_user")}
            disabled={!!policy.IsAdministrator}
          >
            <SettingSwitch
              accessibilityLabel={t("server_admin.block_user")}
              disabled={!!policy.IsAdministrator}
              value={!!policy.IsDisabled}
              onValueChange={(value) =>
                void updatePolicy(userId, () => ({ IsDisabled: value }))
              }
            />
          </ListItem>
        </ListGroup>
      )}

      {libraries && (
        <ListGroup title={t("server_admin.library_access")}>
          <ListItem title={t("server_admin.all_libraries")}>
            <SettingSwitch
              accessibilityLabel={t("server_admin.all_libraries")}
              value={!!policy.EnableAllFolders}
              onValueChange={(value) =>
                void updatePolicy(userId, () => ({
                  EnableAllFolders: value,
                  // Starts from every library, to take some away: an empty
                  // list would hide them all at once.
                  EnabledFolders: value
                    ? []
                    : libraries.flatMap(({ Id }) => (Id ? [Id] : [])),
                }))
              }
            />
          </ListItem>
          {!policy.EnableAllFolders &&
            libraries.map((library) => (
              <ListItem key={library.Id} title={library.Name}>
                <SettingSwitch
                  accessibilityLabel={library.Name ?? undefined}
                  value={canOpenLibrary(policy, library.Id ?? "")}
                  onValueChange={(value) =>
                    void updatePolicy(userId, (current) => ({
                      EnabledFolders: withLibrary(
                        current,
                        library.Id ?? "",
                        value,
                      ),
                    }))
                  }
                />
              </ListItem>
            ))}
        </ListGroup>
      )}

      {!!limits?.length && (
        <ListGroup
          description={<Hint>{t("server_admin.rating_limit_desc")}</Hint>}
        >
          <ListItem title={t("server_admin.rating_limit")}>
            <PlatformDropdown
              groups={ratingOptions}
              title={t("server_admin.rating_limit")}
              accessibilityLabel={t("server_admin.rating_limit")}
              accessibilityValue={ratingLabel}
              trigger={
                <View className='flex flex-row items-center justify-between pl-3 py-1.5'>
                  <Text
                    className='mr-1 text-[#8E8D91] shrink'
                    numberOfLines={1}
                  >
                    {ratingLabel}
                  </Text>
                  <Ionicons
                    name='chevron-expand-sharp'
                    size={18}
                    color='#5A5960'
                  />
                </View>
              }
            />
          </ListItem>
        </ListGroup>
      )}

      {!isSelf && (
        <View className='flex flex-col gap-y-2'>
          <Input
            placeholder={t("server_admin.new_password")}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize='none'
            textContentType='newPassword'
            maxLength={500}
          />
          <Button
            color='accent'
            loading={busy}
            disabled={busy || !newPassword}
            onPress={() => void savePassword()}
          >
            {t("server_admin.set_password")}
          </Button>
          <View className='pl-4 mt-1'>
            <Hint>{t("server_admin.set_password_desc")}</Hint>
          </View>
        </View>
      )}

      {!isSelf && (
        <ListGroup>
          <ListItem
            title={t("server_admin.delete_user")}
            textColor='red'
            onPress={confirmDeletion}
          />
        </ListGroup>
      )}
    </ServerAdminScroll>
  );
};
