import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Platform, ScrollView, TextInput, View } from "react-native";
import { toast } from "sonner-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { EPUB_FONT_SCALES } from "@/constants/Books";
import { useDownloadedBooks } from "@/hooks/useBooks";
import { useHaptic } from "@/hooks/useHaptic";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  type ComicReadingDirection,
  type ReaderTheme,
  useSettings,
} from "@/utils/atoms/settings";
import { deleteBookDownload } from "@/utils/books/files";
import { isPlausibleEmail } from "@/utils/books/send";

/**
 * E-books and comics: the Send to Kindle address, how the reader looks and
 * turns pages, and the books kept for offline reading. The address check is
 * covered by utils/books/send.test.ts.
 */
export default function BookSettingsPage() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { settings, updateSettings, pluginSettings } = useSettings();
  const successHaptic = useHaptic("success");
  const downloads = useDownloadedBooks();

  const [address, setAddress] = useState(settings.kindleEmail);
  useEffect(() => setAddress(settings.kindleEmail), [settings.kindleEmail]);
  const addressInvalid = address.trim() !== "" && !isPlausibleEmail(address);
  const kindleLocked = pluginSettings?.kindleEmail?.locked;

  const saveAddress = useCallback(() => {
    const value = address.trim();
    if (value !== "" && !isPlausibleEmail(value)) return;
    if (value !== settings.kindleEmail) updateSettings({ kindleEmail: value });
  }, [address, settings.kindleEmail, updateSettings]);

  const radio = useCallback(
    <T extends string | number>(
      values: readonly T[],
      current: T,
      label: (value: T) => string,
      onPick: (value: T) => void,
      disabled?: boolean,
    ) => (
      <PlatformDropdown
        disabled={disabled}
        groups={[
          {
            options: values.map((value) => ({
              type: "radio" as const,
              label: label(value),
              value: String(value),
              selected: current === value,
              onPress: () => onPick(value),
            })),
          },
        ]}
        trigger={
          <View className='flex flex-row items-center justify-between py-1.5 pl-3'>
            <Text className='mr-1 text-[#8E8D91]'>{label(current)}</Text>
            <Ionicons name='chevron-expand-sharp' size={18} color='#5A5960' />
          </View>
        }
      />
    ),
    [],
  );

  const onDeleteDownloads = useCallback(() => {
    Alert.alert(
      t("books.settings.delete_downloads"),
      t("books.settings.delete_downloads_confirm"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () => {
            for (const entry of downloads) {
              if (entry.item.Id) deleteBookDownload(entry.item.Id);
            }
            successHaptic();
            toast.success(t("books.settings.downloads_deleted"));
          },
        },
      ],
    );
  }, [downloads, successHaptic, t]);

  const themes = useMemo(() => ["light", "sepia", "dark"] as ReaderTheme[], []);
  const directions = useMemo(
    () => ["ltr", "rtl"] as ComicReadingDirection[],
    [],
  );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior='automatic'
      keyboardShouldPersistTaps='handled'
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingBottom: insets.bottom + 40,
      }}
    >
      <View
        className='p-4 flex flex-col'
        style={{ paddingTop: Platform.OS === "android" ? 10 : 0 }}
      >
        <ListGroup
          title={t("books.settings.kindle_title")}
          description={
            <Text className='text-[#8E8D91] text-xs'>
              {t("books.settings.kindle_description")}
            </Text>
          }
        >
          <View className='px-4 py-3 bg-neutral-900'>
            <Text className='text-white mb-2'>
              {t("books.settings.kindle_address")}
            </Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              onBlur={saveAddress}
              onSubmitEditing={saveAddress}
              editable={!kindleLocked}
              placeholder={t("books.settings.kindle_placeholder")}
              placeholderTextColor='#5A5960'
              keyboardType='email-address'
              autoCapitalize='none'
              autoCorrect={false}
              autoComplete='email'
              textContentType='emailAddress'
              returnKeyType='done'
              className='bg-neutral-800 rounded-lg px-3 py-2.5 text-white'
              accessibilityLabel={t("books.settings.kindle_address")}
            />
            {addressInvalid && (
              <Text className='text-red-400 text-xs mt-1.5'>
                {t("books.settings.kindle_invalid")}
              </Text>
            )}
          </View>
        </ListGroup>

        <View className='mt-4'>
          <ListGroup title={t("books.settings.reading_title")}>
            <ListItem
              title={t("books.reader.direction")}
              disabled={pluginSettings?.comicReadingDirection?.locked}
            >
              {radio(
                directions,
                settings.comicReadingDirection,
                (value) => t(`books.reader.direction_${value}`),
                (comicReadingDirection) =>
                  updateSettings({ comicReadingDirection }),
                pluginSettings?.comicReadingDirection?.locked,
              )}
            </ListItem>
            <ListItem
              title={t("books.reader.theme")}
              disabled={pluginSettings?.readerTheme?.locked}
            >
              {radio(
                themes,
                settings.readerTheme,
                (value) => t(`books.reader.theme_${value}`),
                (readerTheme) => updateSettings({ readerTheme }),
                pluginSettings?.readerTheme?.locked,
              )}
            </ListItem>
            <ListItem
              title={t("books.reader.text_size")}
              disabled={pluginSettings?.readerFontScale?.locked}
            >
              {radio(
                EPUB_FONT_SCALES,
                settings.readerFontScale as (typeof EPUB_FONT_SCALES)[number],
                (value) => `${value}%`,
                (readerFontScale) => updateSettings({ readerFontScale }),
                pluginSettings?.readerFontScale?.locked,
              )}
            </ListItem>
          </ListGroup>
        </View>

        <View className='mt-4'>
          <ListGroup
            title={t("books.settings.storage_title")}
            description={
              <Text className='text-[#8E8D91] text-xs'>
                {t("books.settings.storage_description")}
              </Text>
            }
          >
            <ListItem
              title={t("books.settings.delete_downloads")}
              subtitle={t("books.settings.book_count", {
                count: downloads.length,
              })}
              textColor='red'
              disabled={downloads.length === 0}
              onPress={onDeleteDownloads}
            />
          </ListGroup>
        </View>
      </View>
    </ScrollView>
  );
}
