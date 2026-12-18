import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type StyleProp,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import { toast } from "sonner-native";
import { Button } from "@/components/Button";
import { Input } from "@/components/common/Input";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import useRouter from "@/hooks/useAppRouter";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import { useItemMetadata } from "@/hooks/useItemMetadata";
import {
  isValidRating,
  isValidYear,
  type MetadataForm,
  metadataChanges,
  metadataForm,
} from "@/utils/jellyfin/itemMetadata";

// `style` is the gap of the form's column, which belongs around the label too.
const Field: React.FC<TextInputProps & { label: string }> = ({
  label,
  style,
  ...props
}) => (
  <View style={style as StyleProp<ViewStyle>}>
    <Text className='ml-4 mb-1 text-[#8E8D91] text-xs'>{label}</Text>
    <Input
      accessibilityLabel={label}
      style={props.multiline ? { minHeight: 140 } : undefined}
      {...props}
    />
  </View>
);

/** Filled once with the item it opened on, so a refetch keeps what was typed. */
const EditForm: React.FC<{
  item: BaseItemDto;
  onSave: (changes: BaseItemDto) => Promise<boolean>;
  /** The gap of the page's column. */
  style?: StyleProp<ViewStyle>;
}> = ({ item, onSave, style }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const [before] = useState(() => metadataForm(item));
  const [form, setForm] = useState(before);
  const [busy, setBusy] = useState(false);
  const changes = metadataChanges(before, form);
  const changed = Object.keys(changes).length > 0;

  const field = (key: Exclude<keyof MetadataForm, "locked">) => ({
    value: form[key],
    onChangeText: (value: string) =>
      setForm((current) => ({ ...current, [key]: value })),
  });

  const save = async () => {
    if (!isValidYear(form.year)) {
      toast.error(t("server_admin.invalid_year"));
      return;
    }
    if (!isValidRating(form.communityRating)) {
      toast.error(t("server_admin.invalid_rating"));
      return;
    }
    setBusy(true);
    const saved = await onSave(changes);
    setBusy(false);
    if (saved) router.back();
  };

  return (
    <View className='flex flex-col gap-y-4' style={style}>
      <Field label={t("server_admin.field_name")} {...field("name")} />
      <Field
        label={t("server_admin.field_original_title")}
        {...field("originalTitle")}
      />
      <Field label={t("server_admin.field_sort_name")} {...field("sortName")} />
      <Field
        label={t("server_admin.field_year")}
        {...field("year")}
        keyboardType='numbers-and-punctuation'
        maxLength={4}
      />
      <Field
        label={t("server_admin.field_official_rating")}
        {...field("officialRating")}
        autoCorrect={false}
      />
      <Field
        label={t("server_admin.field_community_rating")}
        {...field("communityRating")}
        keyboardType='numbers-and-punctuation'
      />
      <Field label={t("server_admin.field_genres")} {...field("genres")} />
      <Field label={t("server_admin.field_tags")} {...field("tags")} />
      <Field
        label={t("server_admin.field_overview")}
        {...field("overview")}
        multiline
        textAlignVertical='top'
      />
      <ListGroup
        description={
          <Text className='text-xs text-neutral-500'>
            {t("server_admin.lock_metadata_desc")}
          </Text>
        }
      >
        <ListItem title={t("server_admin.lock_metadata")}>
          <SettingSwitch
            accessibilityLabel={t("server_admin.lock_metadata")}
            value={form.locked}
            onValueChange={(locked) =>
              setForm((current) => ({ ...current, locked }))
            }
          />
        </ListItem>
      </ListGroup>
      <Button
        color='accent'
        loading={busy}
        disabled={busy || !changed || !form.name.trim()}
        onPress={() => void save()}
      >
        {t("server_admin.save_metadata")}
      </Button>
    </View>
  );
};

/** An item's metadata: fetched again from the internet, or edited by hand. */
export const ItemMetadataPage: React.FC<{ itemId: string }> = ({ itemId }) => {
  const { t } = useTranslation();
  const confirm = useConfirmDelete();
  const { data: item, isError, save, refresh } = useItemMetadata(itemId);

  if (!item)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={isError ? t("server_admin.metadata_unavailable") : undefined}
        />
      </ServerAdminScroll>
    );

  return (
    <ServerAdminScroll>
      <Text className='text-xl font-semibold'>
        {[item.SeriesName, item.Name].filter(Boolean).join(" – ")}
      </Text>
      <ListGroup title={t("server_admin.refresh_metadata")}>
        <ListItem
          icon='add-circle'
          title={t("server_admin.refresh_missing")}
          onPress={() => void refresh(false)}
        />
        <ListItem
          icon='refresh-circle'
          title={t("server_admin.refresh_replace")}
          onPress={() =>
            confirm({
              title: t("server_admin.refresh_replace_confirm"),
              message: t("server_admin.refresh_replace_confirm_desc"),
              confirmLabel: t("server_admin.refresh_replace"),
              onConfirm: () => void refresh(true),
            })
          }
        />
      </ListGroup>
      <EditForm item={item} onSave={save} />
    </ServerAdminScroll>
  );
};
