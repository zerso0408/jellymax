import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { toast } from "sonner-native";
import { BookCover } from "@/components/books/BookCover";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { Colors } from "@/constants/Colors";
import { useBookActions } from "@/hooks/useBookActions";
import {
  bookCardShare,
  useBookDownload,
  useBookItem,
  useBookProgressMap,
} from "@/hooks/useBooks";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { userAtom } from "@/utils/atoms/api";
import {
  bookCategory,
  bookExtension,
  bookFormatLabel,
  bookReaderKind,
} from "@/utils/books/format";
import { bookAuthors } from "@/utils/books/library";
import { canSendToKindle } from "@/utils/books/send";
import { logAndCaptureError } from "@/utils/log";

const OVERVIEW_LINES = 5;
/** The cover's share of the window's short side. */
const COVER_WIDTH_RATIO = 0.46;
const COVER_MAX_WIDTH = 260;

/**
 * An e-book or a comic: its cover, who wrote it, how far in, what it is
 * about, and what can be done with it: read it, keep it for offline, mail
 * it to a Kindle, hand it to another app.
 */
export default function BookScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const user = useAtomValue(userAtom);
  const coverWidth = Math.min(
    COVER_MAX_WIDTH,
    Math.round(Math.min(window.width, window.height) * COVER_WIDTH_RATIO),
  );

  const { item, isLoading, isOffline } = useBookItem(bookId);
  const items = useMemo(() => (item ? [item] : []), [item]);
  const progress = useBookProgressMap(items).get(bookId ?? "");
  const download = useBookDownload(item);
  const actions = useBookActions(item);
  const [overviewOpen, setOverviewOpen] = useState(false);

  const onDownload = useCallback(() => {
    if (!item) return;
    if (download.state === "done") {
      Alert.alert(t("books.delete_download"), item.Name ?? "", [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () => download.remove(),
        },
      ]);
      return;
    }
    if (download.state === "downloading") return;
    download
      .download()
      .then((done) => {
        if (done) toast.success(t("books.downloaded"));
      })
      .catch((error) => {
        logAndCaptureError("Downloading a book failed", error);
        toast.error(t("books.download_failed"));
      });
  }, [download, item, t]);

  if (!item) {
    return (
      <View className='flex-1 justify-center items-center bg-black px-6'>
        {isLoading ? (
          <Loader />
        ) : (
          <Text className='text-neutral-500 text-center'>
            {isOffline ? t("books.not_downloaded") : t("books.not_found")}
          </Text>
        )}
      </View>
    );
  }

  const extension = bookExtension(item);
  const readable = bookReaderKind(extension) !== "unsupported";
  const finished = !!item.UserData?.Played;
  const share = bookCardShare(item, progress);
  const started = !finished && (share ?? 0) > 0;
  const startedElsewhere =
    !finished &&
    share == null &&
    (item.UserData?.PlaybackPositionTicks ?? 0) > 0;
  const authors = bookAuthors(item);
  const meta = [
    bookFormatLabel(extension),
    bookCategory(extension) === "comic"
      ? t("books.kind.comic")
      : t("books.kind.book"),
    item.ProductionYear ? String(item.ProductionYear) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const readLabel = finished
    ? t("books.read_again")
    : started || startedElsewhere
      ? t("books.continue")
      : t("books.read");

  const kindleReady = canSendToKindle(item);
  const menuGroups = [
    {
      options: [
        ...(kindleReady
          ? [
              {
                type: "action" as const,
                label: t("books.send_to_kindle"),
                onPress: () => void actions.kindle(),
              },
            ]
          : []),
        {
          type: "action" as const,
          label: t("books.open_in"),
          onPress: () => void actions.share(),
        },
        {
          type: "action" as const,
          label: finished
            ? t("books.mark_unfinished")
            : t("books.mark_finished"),
          onPress: () => void actions.setFinished(!finished),
          disabled: isOffline || !user,
        },
      ],
    },
  ];

  return (
    <ScrollView
      className='flex-1 bg-black'
      contentContainerStyle={{
        paddingTop: insets.top + 56,
        paddingBottom: insets.bottom + 60,
        paddingLeft: insets.left + 20,
        paddingRight: insets.right + 20,
      }}
    >
      <View className='items-center'>
        <View
          style={{
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.5,
            shadowRadius: 18,
            elevation: 12,
          }}
        >
          <BookCover item={item} width={coverWidth} />
        </View>
        <Text className='text-white text-2xl font-bold mt-5 text-center'>
          {item.Name}
        </Text>
        {!!item.SeriesName && (
          <Text className='text-neutral-300 text-sm mt-1 text-center'>
            {item.IndexNumber != null
              ? t("books.series_volume", {
                  series: item.SeriesName,
                  number: item.IndexNumber,
                })
              : item.SeriesName}
          </Text>
        )}
        {authors.length > 0 && (
          <Text className='text-accent-400 text-base mt-1 text-center'>
            {authors.join(", ")}
          </Text>
        )}
        {!!meta && (
          <Text className='text-neutral-500 text-xs mt-1.5'>{meta}</Text>
        )}
      </View>

      {(started || finished) && (
        <View className='mt-5'>
          <View className='h-1.5 rounded-full bg-neutral-800 overflow-hidden'>
            <View
              className='h-full bg-accent-500'
              style={{
                width: `${Math.min(finished ? 1 : (share ?? 0), 1) * 100}%`,
              }}
            />
          </View>
          <Text className='text-neutral-400 text-xs mt-1.5'>
            {finished
              ? t("books.finished")
              : t("books.progress_percent", {
                  percent: Math.round((share ?? 0) * 100),
                })}
          </Text>
        </View>
      )}

      <View className='flex-row items-center mt-5' style={{ gap: 12 }}>
        <TouchableOpacity
          onPress={actions.openReader}
          disabled={!readable}
          className={`flex-1 flex-row items-center justify-center rounded-full py-3.5 ${
            readable ? "bg-accent-600" : "bg-neutral-800"
          }`}
          accessibilityRole='button'
        >
          <Ionicons
            name='book-outline'
            size={20}
            color={readable ? Colors.onPrimary : "white"}
          />
          <Text
            className={`font-semibold ml-2 ${readable ? "text-black" : "text-white"}`}
          >
            {readLabel}
          </Text>
        </TouchableOpacity>
        {(download.canDownload || download.state !== "none") && (
          <TouchableOpacity
            onPress={onDownload}
            className='bg-neutral-800 rounded-full items-center justify-center'
            style={{ width: 50, height: 50 }}
            accessibilityRole='button'
            accessibilityLabel={
              download.state === "done"
                ? t("books.delete_download")
                : t("books.download")
            }
          >
            {download.state === "downloading" ? (
              <ActivityIndicator size='small' color='white' />
            ) : (
              <Ionicons
                name={
                  download.state === "done"
                    ? "checkmark-circle"
                    : "arrow-down-circle-outline"
                }
                size={24}
                color={download.state === "done" ? "#22c55e" : "white"}
              />
            )}
          </TouchableOpacity>
        )}
        <PlatformDropdown
          title={item.Name ?? undefined}
          groups={menuGroups}
          trigger={
            <View
              className='bg-neutral-800 rounded-full items-center justify-center'
              style={{ width: 50, height: 50 }}
              accessibilityRole='button'
              accessibilityLabel={t("books.more")}
            >
              {actions.busy ? (
                <ActivityIndicator size='small' color='white' />
              ) : (
                <Ionicons name='ellipsis-horizontal' size={22} color='white' />
              )}
            </View>
          }
        />
      </View>

      {!readable && (
        <Text className='text-neutral-400 text-sm mt-3'>
          {t("books.reader.unsupported_format", {
            format: bookFormatLabel(extension) ?? "?",
          })}
        </Text>
      )}

      {/* Comics and other formats Kindle refuses keep only "Open in" */}
      {kindleReady && (
        <TouchableOpacity
          onPress={() => void actions.kindle()}
          disabled={!!actions.busy}
          className='flex-row items-center mt-4 bg-neutral-900 rounded-xl px-4 py-3'
          accessibilityRole='button'
        >
          <Ionicons name='paper-plane-outline' size={18} color='white' />
          <Text className='text-white ml-3 flex-1'>
            {t("books.send_to_kindle")}
          </Text>
          {actions.busy === "kindle" ? (
            <ActivityIndicator size='small' color='white' />
          ) : (
            <Ionicons name='chevron-forward' size={16} color='#737373' />
          )}
        </TouchableOpacity>
      )}

      {!!item.Overview && (
        <TouchableOpacity
          className='mt-5'
          activeOpacity={0.8}
          onPress={() => setOverviewOpen((open) => !open)}
        >
          <Text
            className='text-neutral-300 text-sm leading-5'
            numberOfLines={overviewOpen ? undefined : OVERVIEW_LINES}
          >
            {item.Overview.replace(/<[^>]+>/g, "")}
          </Text>
          <Text className='text-accent-400 text-xs mt-1'>
            {overviewOpen ? t("books.less") : t("books.more")}
          </Text>
        </TouchableOpacity>
      )}

      {!!item.Genres?.length && (
        <Text className='text-neutral-500 text-xs mt-4'>
          {item.Genres.join(" · ")}
        </Text>
      )}
    </ScrollView>
  );
}
