import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { toast } from "sonner-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { Colors } from "@/constants/Colors";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { pluginLanguage } from "@/utils/homeScreenSections";
import {
  fetchHomeScreenEditorState,
  type HomeRowSetting,
  type HomeScreenUserSettings,
  moveRow,
  saveHomeScreenUserSettings,
  toUserSettings,
} from "@/utils/homeScreenSettings";
import { getAcceptLanguage } from "@/utils/jellyfin/acceptLanguage";

/** Saves go out one after another, so the last change is the one kept. */
const SAVE_SCOPE = { id: "homeScreenUserSettings" };

const MoveButton = ({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: "chevron-up" | "chevron-down";
  label: string;
  disabled: boolean;
  onPress: () => void;
}) => (
  <TouchableOpacity
    accessibilityRole='button'
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    hitSlop={6}
    className='px-1.5'
  >
    <Ionicons
      name={icon}
      size={20}
      color={disabled ? "#3f3f46" : Colors.primary}
    />
  </TouchableOpacity>
);

/**
 * The user's own home: which Home Screen Sections rows show and in which
 * order. Kept by the plugin on the server, so it applies on every device the
 * user signs in on; the admin's locked rows show but cannot be turned off.
 */
export const HomeScreenSettings = () => {
  const { t, i18n } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const queryClient = useQueryClient();
  const language = pluginLanguage(getAcceptLanguage() ?? i18n.language);

  const editor = useQuery({
    queryKey: ["homeScreenEditor", api?.basePath, user?.Id, language],
    queryFn: () => fetchHomeScreenEditorState(api!, user!.Id!, language),
    enabled: !!api && !!user?.Id,
    // Read fresh each time the page opens: another device may have changed it.
    gcTime: 0,
  });

  const [rows, setRows] = useState<HomeRowSetting[] | null>(null);
  useEffect(() => {
    if (editor.data) setRows(editor.data.rows);
  }, [editor.data]);

  const save = useMutation({
    scope: SAVE_SCOPE,
    mutationFn: (settings: HomeScreenUserSettings) =>
      saveHomeScreenUserSettings(api!, settings),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["home", "homeScreenSections"],
      }),
    onError: () => {
      toast.error(t("home.settings.home_screen.save_failed"));
      void editor.refetch();
    },
  });

  const change = (next: HomeRowSetting[]) => {
    if (!editor.data) return;
    setRows(next);
    save.mutate(toUserSettings(editor.data, next));
  };

  const reset = () => {
    if (!editor.data) return;
    const defaults = new Set(editor.data.settings.DefaultEnabledSections);
    save.mutate(
      {
        ...editor.data.settings,
        EnabledSections: [...defaults],
        SectionOrder: [],
      },
      { onSuccess: () => void editor.refetch() },
    );
  };

  const titleOf = (row: HomeRowSetting) =>
    row.members ? t("home.settings.home_screen.events") : row.title;

  if (editor.isError) {
    return (
      <Text className='px-4 text-neutral-500'>
        {t("home.settings.home_screen.load_failed")}
      </Text>
    );
  }

  if (!rows) {
    return (
      <View className='mt-4'>
        <Loader />
      </View>
    );
  }

  return (
    <View>
      <ListGroup title={t("home.settings.home_screen.rows")}>
        {rows.map((row, index) => (
          <ListItem
            key={row.id}
            title={titleOf(row)}
            subtitle={
              row.locked
                ? t("home.settings.home_screen.locked")
                : row.members
                  ? t("home.settings.home_screen.events_hint")
                  : undefined
            }
          >
            <View className='flex flex-row items-center'>
              <MoveButton
                icon='chevron-up'
                label={t("home.settings.home_screen.move_up", {
                  name: titleOf(row),
                })}
                disabled={index === 0}
                onPress={() => change(moveRow(rows, index, index - 1))}
              />
              <MoveButton
                icon='chevron-down'
                label={t("home.settings.home_screen.move_down", {
                  name: titleOf(row),
                })}
                disabled={index === rows.length - 1}
                onPress={() => change(moveRow(rows, index, index + 1))}
              />
              <View className='ml-2'>
                {row.locked ? (
                  <Ionicons name='lock-closed' size={18} color='#9899A1' />
                ) : (
                  <SettingSwitch
                    accessibilityLabel={titleOf(row)}
                    value={row.enabled}
                    onValueChange={(enabled) =>
                      change(
                        rows.map((other) =>
                          other.id === row.id ? { ...other, enabled } : other,
                        ),
                      )
                    }
                  />
                )}
              </View>
            </View>
          </ListItem>
        ))}
      </ListGroup>
      <Text className='px-4 text-xs text-neutral-500 mt-1'>
        {t("home.settings.home_screen.description")}
      </Text>
      <View className='mt-6'>
        <ListGroup>
          <ListItem
            title={t("home.settings.home_screen.reset")}
            textColor='accent'
            onPress={reset}
          />
        </ListGroup>
      </View>
    </View>
  );
};
