import { Ionicons } from "@expo/vector-icons";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, useWindowDimensions, View } from "react-native";
import { AudiobookCover } from "@/components/audiobooks/AudiobookCover";
import {
  type AudiobookPlayerTabItem,
  AudiobookPlayerTabs,
} from "@/components/audiobooks/AudiobookPlayerTabs";
import { BookBackdrop } from "@/components/audiobooks/BookBackdrop";
import { Text } from "@/components/common/Text";
import { WebBarButton } from "@/components/video-player/controls/WebBarButton";
import { WebVolumeControl } from "@/components/video-player/controls/WebVolumeControl";
import {
  WEB_AUDIOBOOK_MAX_WIDTH,
  WEB_PLAYER_COVER_MAX,
  WEB_PLAYER_COVER_TEXT_HEIGHT,
  WEB_PLAYER_PANEL_MAX_WIDTH,
} from "@/constants/WebAudiobooks";
import type { Audiobook } from "@/utils/audiobooks/books";
import { authorLine } from "@/utils/audiobooks/books";

const PAGE_PADDING = 32;
const PAGE_BACKGROUND = "#0b0b0b";

type PanelTab = "chapters" | "bookmarks" | "queue";

interface Props {
  book: Audiobook;
  onClose: () => void;
  /** Ends the book and closes; closing alone leaves it in the mini player. */
  onStop: () => void;
  /** Kept clear at the top right for the desktop app's window buttons. */
  chromeRight: number;
  tabs: AudiobookPlayerTabItem[];
  panels: Record<PanelTab, ReactNode>;
  /** The chapter playing, and what is left of the book. */
  chapterTitle?: string;
  timeLeft: string;
  stats: ReactNode;
  timeline: ReactNode;
  transport: ReactNode;
  /** Speed, sleep timer and bookmark. */
  extras: ReactNode;
}

/**
 * The audiobook player in a browser or desktop window: the cover on the left,
 * the chapters, bookmarks and queue beside it, and every control in one bar at
 * the bottom, where it stays whatever the window's height.
 */
export const WebAudiobookPlayer: React.FC<Props> = ({
  book,
  onClose,
  onStop,
  chromeRight,
  tabs,
  panels,
  chapterTitle,
  timeLeft,
  stats,
  timeline,
  transport,
  extras,
}) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<PanelTab>(
    tabs.some((item) => item.tab === "chapters") ? "chapters" : "bookmarks",
  );
  // The room the cover has depends on the bar under it, so it is measured.
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const coverSize = Math.max(
    120,
    Math.min(
      WEB_PLAYER_COVER_MAX,
      room.width,
      room.height - WEB_PLAYER_COVER_TEXT_HEIGHT,
    ),
  );

  return (
    <View style={{ flex: 1, backgroundColor: PAGE_BACKGROUND }}>
      <BookBackdrop book={book} fadeTo={PAGE_BACKGROUND} />

      <View
        className='flex-row items-center px-4'
        style={{ height: 52, marginRight: chromeRight }}
      >
        <TouchableOpacity
          onPress={onClose}
          className='p-2'
          accessibilityRole='button'
          accessibilityLabel={t("common.close")}
        >
          <Ionicons name='chevron-down' size={26} color='white' />
        </TouchableOpacity>
      </View>

      <View
        className='flex-1 flex-row self-center'
        style={{
          width: Math.min(width, WEB_AUDIOBOOK_MAX_WIDTH),
          paddingHorizontal: PAGE_PADDING,
          paddingBottom: 20,
          gap: 40,
          minHeight: 0,
        }}
      >
        <View
          testID='web-audiobook-cover-column'
          className='flex-1 items-center justify-center'
          style={{ minWidth: 0 }}
          onLayout={(event) => {
            const { width: w, height: h } = event.nativeEvent.layout;
            setRoom({ width: w, height: h });
          }}
        >
          {room.width > 0 && (
            <>
              <AudiobookCover
                book={book}
                size={coverSize}
                style={{ boxShadow: "0 16px 48px rgba(0,0,0,0.6)" }}
              />
              <Text
                numberOfLines={2}
                className='text-white text-2xl font-bold text-center mt-6'
              >
                {book.title}
              </Text>
              {authorLine(book) && (
                <Text
                  numberOfLines={1}
                  className='text-neutral-300 text-base text-center mt-1'
                >
                  {authorLine(book)}
                </Text>
              )}
              <Text className='text-neutral-400 text-sm text-center mt-1'>
                {timeLeft}
              </Text>
              {stats}
            </>
          )}
        </View>

        <View
          className='rounded-2xl overflow-hidden'
          style={{
            width: "46%",
            maxWidth: WEB_PLAYER_PANEL_MAX_WIDTH,
            backgroundColor: "rgba(0,0,0,0.35)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
          }}
        >
          <View className='flex-row p-3'>
            <AudiobookPlayerTabs
              tabs={tabs}
              activeTab={tab}
              onSelect={(next) => setTab(next as PanelTab)}
              showLabels
            />
          </View>
          <View style={{ flex: 1, minHeight: 0 }}>{panels[tab]}</View>
        </View>
      </View>

      <View
        style={{
          borderTopWidth: 1,
          borderColor: "rgba(255,255,255,0.08)",
          backgroundColor: "rgba(0,0,0,0.35)",
        }}
      >
        <View
          className='self-center'
          style={{
            width: Math.min(width, WEB_AUDIOBOOK_MAX_WIDTH),
            paddingHorizontal: PAGE_PADDING,
            paddingTop: 14,
            paddingBottom: 14,
          }}
        >
          {!!chapterTitle && (
            <Text
              numberOfLines={1}
              className='text-neutral-300 text-sm text-center mb-2'
            >
              {chapterTitle}
            </Text>
          )}
          {timeline}
          <View className='flex-row items-center mt-2'>
            <View className='flex-1 flex-row items-center' style={{ gap: 8 }}>
              {extras}
            </View>
            {transport}
            <View className='flex-1 flex-row items-center justify-end'>
              <WebVolumeControl />
              <WebBarButton
                testID='web-audiobook-stop'
                icon='stop'
                label={t("common.stop")}
                onPress={onStop}
              />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};
