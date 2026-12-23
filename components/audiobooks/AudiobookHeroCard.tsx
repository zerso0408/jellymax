import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { useAtomValue } from "jotai";
import type React from "react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { AudiobookCover } from "@/components/audiobooks/AudiobookCover";
import { HoverTouchable } from "@/components/common/HoverTouchable";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import useRouter from "@/hooks/useAppRouter";
import { useAudiobookPlayer } from "@/providers/AudiobookPlayerProvider";
import { apiAtom } from "@/utils/atoms/api";
import { type Audiobook, authorLine } from "@/utils/audiobooks/books";
import { formatBookLength, formatTimeLeft } from "@/utils/audiobooks/format";
import { audiobookCoverUrl } from "@/utils/audiobooks/images";

const COVER_SIZE = 132;
const CARD_RADIUS = 16;
const PLAY_BUTTON_SIZE = 44;
const PLAY_GLYPH_SIZE = 18;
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

  const author = authorLine(book);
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
          </View>
          <View className='flex-row items-center' style={{ gap: 12 }}>
            <Pressable
              onPress={onPlay}
              accessibilityRole='button'
              accessibilityLabel={playLabel}
              hitSlop={8}
              style={({ pressed }) => [
                styles.playButton,
                pressed && styles.playButtonPressed,
              ]}
            >
              <SymbolView
                name={isPlayingThis ? "pause.fill" : "play.fill"}
                tintColor='#000000'
                size={PLAY_GLYPH_SIZE}
                // The play triangle's weight sits left of its box: nudged to look centred.
                style={isPlayingThis ? undefined : { marginLeft: 2 }}
                fallback={
                  <Ionicons
                    name={isPlayingThis ? "pause" : "play"}
                    size={PLAY_GLYPH_SIZE}
                    color='#000000'
                    style={isPlayingThis ? undefined : { marginLeft: 2 }}
                  />
                }
              />
            </Pressable>
            <View className='flex-1'>
              {author && (
                <Text
                  numberOfLines={1}
                  className='text-white text-sm font-semibold'
                >
                  {author}
                </Text>
              )}
              {detail && (
                <Text numberOfLines={1} className='text-neutral-300 text-xs'>
                  {detail}
                </Text>
              )}
              {started && (
                <View className='h-1 rounded-full bg-white/20 overflow-hidden mt-1.5'>
                  <View
                    className='h-full bg-white'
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

const styles = StyleSheet.create({
  // A white disc with a black glyph and a soft shadow, as Apple Music's and
  // Apple Books' play buttons over artwork.
  playButton: {
    width: PLAY_BUTTON_SIZE,
    height: PLAY_BUTTON_SIZE,
    borderRadius: PLAY_BUTTON_SIZE / 2,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  playButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.92 }],
  },
});
