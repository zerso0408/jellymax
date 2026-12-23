import { useAtomValue } from "jotai";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { AudiobookCover } from "@/components/audiobooks/AudiobookCover";
import {
  type AudiobookPlayerTabItem,
  AudiobookPlayerTabs,
} from "@/components/audiobooks/AudiobookPlayerTabs";
import {
  WebAudioPlayer,
  type WebAudioPlayerProps,
} from "@/components/music/WebAudioPlayer";
import { WEB_BACKDROP_IMAGE_SIZE } from "@/constants/WebAudioPlayers";
import { apiAtom } from "@/utils/atoms/api";
import { type Audiobook, authorLine } from "@/utils/audiobooks/books";
import { audiobookCoverUrl } from "@/utils/audiobooks/images";

type PanelTab = "chapters" | "bookmarks" | "queue";

interface Props
  extends Pick<
    WebAudioPlayerProps,
    | "onClose"
    | "onStop"
    | "chromeRight"
    | "stats"
    | "timeline"
    | "transport"
    | "extras"
  > {
  book: Audiobook;
  tabs: AudiobookPlayerTabItem[];
  panels: Record<PanelTab, ReactNode>;
  /** The chapter playing, and what is left of the book. */
  chapterTitle?: string;
  timeLeft: string;
}

/**
 * The audiobook player in a browser or desktop window: the chapters, bookmarks
 * and queue beside the cover.
 */
export const WebAudiobookPlayer: React.FC<Props> = ({
  book,
  tabs,
  panels,
  chapterTitle,
  timeLeft,
  ...frame
}) => {
  const api = useAtomValue(apiAtom);
  const [tab, setTab] = useState<PanelTab>(
    tabs.some((item) => item.tab === "chapters") ? "chapters" : "bookmarks",
  );

  return (
    <WebAudioPlayer
      {...frame}
      backdropUri={audiobookCoverUrl(api, book, WEB_BACKDROP_IMAGE_SIZE)}
      renderCover={(size) => <AudiobookCover book={book} size={size} />}
      title={book.title}
      subtitle={authorLine(book)}
      detail={timeLeft}
      caption={chapterTitle}
      panel={
        <>
          <View className='flex-row p-3'>
            <AudiobookPlayerTabs
              tabs={tabs}
              activeTab={tab}
              onSelect={(next) => setTab(next as PanelTab)}
              showLabels
            />
          </View>
          <View style={{ flex: 1, minHeight: 0 }}>{panels[tab]}</View>
        </>
      }
    />
  );
};
