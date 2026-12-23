import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAtomValue } from "jotai";
import type React from "react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, TouchableOpacity, View } from "react-native";
import { AudiobookCover } from "@/components/audiobooks/AudiobookCover";
import { HoverTouchable } from "@/components/common/HoverTouchable";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { useAudiobookPlayer } from "@/providers/AudiobookPlayerProvider";
import { apiAtom } from "@/utils/atoms/api";
import { type Audiobook, authorLine } from "@/utils/audiobooks/books";
import { formatBookLength, formatTimeLeft } from "@/utils/audiobooks/format";
import { audiobookCoverUrl } from "@/utils/audiobooks/images";

const COVER_SIZE = 132;
const CARD_RADIUS = 16;
const PLAY_BUTTON_SIZE = 48;
const PLAY_ICON_SIZE = 22;
/** How much the cover behind the card blurs. */
const BACKDROP_BLUR_RADIUS = 40;
/** The backdrop's cover is only a smear of colour: a small one does. */
const BACKDROP_IMAGE_SIZE = 240;

interface Props {
  book: Audiobook;
  /** Go on with a book being heard, or start one not heard yet. */
  kind: "resume" | "discover";
  libraryId?: string;
  /** Fraction listened. */
  progress?: number;
  secondsLeft?: number;
  /** The whole book's length, shown for one not started. */
  duration?: number;
}

/**
 * The Listen now page's top: one book, large, on its own cover blurred, with
 * how far in and a button that plays it from there. The card opens the book.
 */
export const AudiobookHeroCard: React.FC<Props> = ({
  book,
  kind,
  libraryId,
  progress,
  secondsLeft,
  duration,
}) => {
  const { t } = useTranslation();
  const router = useRouter();
  const api = useAtomValue(apiAtom);
  const player = useAudiobookPlayer();
  const backdrop = useMemo(
    () => audiobookCoverUrl(api, book, BACKDROP_IMAGE_SIZE),
    [api, book],
  );

  const isCurrent = player.book?.id === book.id;
  const isPlayingThis = isCurrent && player.isPlaying;
  const started = kind === "resume" && (isCurrent || (progress ?? 0) > 0);

  const open = useCallback(() => {
    router.push({
      pathname: "/audiobooks/book/[bookId]",
      params: { bookId: book.id, ...(libraryId ? { libraryId } : {}) },
    });
  }, [router, book.id, libraryId]);

  const onPlay = useCallback(() => {
    if (isCurrent) player.togglePlayPause();
    else player.playBook(book);
  }, [isCurrent, player, book]);

  const playLabel = isPlayingThis
    ? t("audiobooks.pause")
    : started
      ? t("audiobooks.resume")
      : t("audiobooks.play");
  const detail =
    started && secondsLeft !== undefined
      ? formatTimeLeft(secondsLeft, t)
      : duration
        ? formatBookLength(duration, t)
        : null;

  return (
    <HoverTouchable
      onPress={open}
      // On web the role makes it a <button>, which cannot hold the play button.
      accessibilityRole={Platform.OS === "web" ? undefined : "button"}
      accessibilityLabel={book.title}
      style={{
        borderRadius: CARD_RADIUS,
        overflow: "hidden",
        marginHorizontal: 16,
        backgroundColor: "#171717",
      }}
    >
      {backdrop ? (
        <Image
          source={{ uri: backdrop }}
          style={{ position: "absolute", inset: 0 }}
          contentFit='cover'
          blurRadius={BACKDROP_BLUR_RADIUS}
          cachePolicy='memory-disk'
        />
      ) : null}
      <LinearGradient
        colors={["rgba(0,0,0,0.25)", "rgba(0,0,0,0.7)"]}
        style={{ position: "absolute", inset: 0 }}
      />
      <View className='flex-row p-4' style={{ gap: 16 }}>
        <AudiobookCover book={book} size={COVER_SIZE} />
        <View className='flex-1 justify-between'>
          <View>
            <Text className='text-accent-300 text-xs font-semibold uppercase tracking-wider'>
              {kind === "resume"
                ? t("audiobooks.continue_listening")
                : t("audiobooks.something_new")}
            </Text>
            <Text
              numberOfLines={2}
              className='text-white text-lg font-bold mt-1'
            >
              {book.title}
            </Text>
            {authorLine(book) && (
              <Text numberOfLines={1} className='text-neutral-300 text-sm'>
                {authorLine(book)}
              </Text>
            )}
          </View>
          <View className='flex-row items-center' style={{ gap: 12 }}>
            <TouchableOpacity
              onPress={onPlay}
              accessibilityRole='button'
              accessibilityLabel={playLabel}
              className='items-center justify-center rounded-full'
              style={{
                width: PLAY_BUTTON_SIZE,
                height: PLAY_BUTTON_SIZE,
                backgroundColor: Colors.primary,
              }}
            >
              <Ionicons
                name={isPlayingThis ? "pause" : "play"}
                size={PLAY_ICON_SIZE}
                color='white'
                // The play triangle's weight sits left of its box: nudged to look centred.
                style={isPlayingThis ? undefined : { marginLeft: 3 }}
              />
            </TouchableOpacity>
            <View className='flex-1'>
              {detail && (
                <Text numberOfLines={1} className='text-neutral-300 text-xs'>
                  {detail}
                </Text>
              )}
              {started && (
                <View className='h-1 rounded-full bg-white/20 overflow-hidden mt-1.5'>
                  <View
                    className='h-full bg-accent-500'
                    style={{
                      width: `${Math.round(Math.min(1, progress ?? 0) * 100)}%`,
                    }}
                  />
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </HoverTouchable>
  );
};
