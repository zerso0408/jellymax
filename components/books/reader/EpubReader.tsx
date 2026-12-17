import {
  type ComponentType,
  forwardRef,
  type RefAttributes,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import type { WebViewMessageEvent, WebViewProps } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import type { PreparedEpub } from "@/utils/books/epubFiles";
import { chapterForUrl } from "@/utils/books/epubLinks";
import {
  type EpubReaderStyle,
  type EpubStart,
  epubReaderCss,
  epubReaderScript,
  parseReaderMessage,
  READER_THEME_COLORS,
  readerCall,
} from "@/utils/books/epubReaderScript";

/** What the reader calls on the web view. */
type WebViewHandle = { injectJavaScript: (script: string) => void };

// Not linked on TV, which reads no books. Typed by hand: the package's class
// type intersects its props with `undefined` by default, which is `never`.
const WebView: ComponentType<
  WebViewProps & RefAttributes<WebViewHandle>
> | null = Platform.isTV ? null : require("react-native-webview").WebView;

export interface EpubReaderHandle {
  next(): void;
  prev(): void;
  /** Opens a chapter, at a share of the way in. */
  goTo(chapter: number, share: number): void;
}

interface Props {
  book: PreparedEpub;
  initialChapter: number;
  initialShare: number;
  style: EpubReaderStyle;
  /** Where the reader is: the chapter, and the page in it of how many. */
  onPosition: (chapter: number, page: number, pages: number) => void;
  onToggleChrome: () => void;
}

/**
 * An EPUB, one chapter at a time, each in a web view laid out in pages by
 * utils/books/epubReaderScript.ts. Turning past a chapter's end opens the
 * next one; a link to another chapter opens it; a link to the web opens the
 * browser.
 */
export const EpubReader = forwardRef<EpubReaderHandle, Props>(
  function EpubReader(
    { book, initialChapter, initialShare, style, onPosition, onToggleChrome },
    ref,
  ) {
    const webView = useRef<WebViewHandle>(null);
    const [chapter, setChapter] = useState(() =>
      Math.min(Math.max(initialChapter, 0), book.chapterUris.length - 1),
    );
    const [start, setStart] = useState<EpubStart>({ share: initialShare });
    const [ready, setReady] = useState(false);
    // The style a chapter opens in is the one current when it opens; later
    // changes reach the open page by script.
    const styleRef = useRef(style);
    styleRef.current = style;

    const open = useCallback(
      (index: number, at: EpubStart) => {
        if (index < 0 || index >= book.chapterUris.length) return;
        setReady(false);
        setStart(at);
        setChapter(index);
      },
      [book.chapterUris.length],
    );

    useImperativeHandle(
      ref,
      () => ({
        next: () => webView.current?.injectJavaScript(readerCall("next()")),
        prev: () => webView.current?.injectJavaScript(readerCall("prev()")),
        goTo: (index, share) => {
          if (index === chapter) {
            webView.current?.injectJavaScript(
              readerCall(`goToShare(${Number(share) || 0})`),
            );
          } else {
            open(index, { share });
          }
        },
      }),
      [chapter, open],
    );

    useEffect(() => {
      webView.current?.injectJavaScript(
        readerCall(`setCss(${JSON.stringify(epubReaderCss(style))})`),
      );
    }, [style]);

    // Built once per chapter opening, see styleRef.
    const script = useMemo(
      () => epubReaderScript(styleRef.current, start),
      [start, chapter],
    );

    const onMessage = useCallback(
      (event: WebViewMessageEvent) => {
        const message = parseReaderMessage(event.nativeEvent.data);
        if (!message) return;
        switch (message.type) {
          case "ready":
          case "page":
            if (message.type === "ready") setReady(true);
            onPosition(chapter, message.page, message.pages);
            break;
          case "edge":
            if (message.dir === "next") open(chapter + 1, { share: 0 });
            else open(chapter - 1, { atEnd: true });
            break;
          case "tap":
            onToggleChrome();
            break;
        }
      },
      [chapter, open, onPosition, onToggleChrome],
    );

    const onShouldStartLoad = useCallback(
      (request: ShouldStartLoadRequest) => {
        const { url } = request;
        if (/^(https?|mailto):/i.test(url)) {
          void Linking.openURL(url).catch(() => undefined);
          return false;
        }
        const target = chapterForUrl(url, book);
        if (target === null) return url.startsWith("about:");
        if (target === chapter) {
          // The chapter loading, or a link into the open one.
          return !ready;
        }
        open(target, { share: 0 });
        return false;
      },
      [book, chapter, open, ready],
    );

    const background = READER_THEME_COLORS[style.theme].background;

    if (!WebView) return null;

    return (
      <View style={[styles.fill, { backgroundColor: background }]}>
        <WebView
          key={`${chapter}:${JSON.stringify(start)}`}
          ref={webView}
          source={{ uri: book.chapterUris[chapter] }}
          originWhitelist={["*"]}
          allowFileAccess
          allowFileAccessFromFileURLs
          allowingReadAccessToURL={book.rootUri}
          injectedJavaScript={script}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onShouldStartLoad}
          scrollEnabled={false}
          bounces={false}
          overScrollMode='never'
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          setSupportMultipleWindows={false}
          textZoom={100}
          contentInsetAdjustmentBehavior='never'
          automaticallyAdjustContentInsets={false}
          style={[styles.fill, { backgroundColor: background }]}
        />
        {!ready && (
          <View
            style={[styles.cover, { backgroundColor: background }]}
            pointerEvents='none'
          >
            <ActivityIndicator color={READER_THEME_COLORS[style.theme].text} />
          </View>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});
