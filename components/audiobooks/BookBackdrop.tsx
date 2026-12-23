import { LinearGradient } from "expo-linear-gradient";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { apiAtom } from "@/utils/atoms/api";
import type { Audiobook } from "@/utils/audiobooks/books";
import { audiobookCoverUrl } from "@/utils/audiobooks/images";

const BLUR_RADIUS = 60;
/** Only a smear of colour: a small cover does. */
const IMAGE_SIZE = 240;

/** The book's cover, blurred and dark, behind a page about it. */
export const BookBackdrop: React.FC<{
  book: Pick<Audiobook, "imageItemId">;
  /** What it fades into at the bottom: the page's own colour. */
  fadeTo: string;
  height?: number;
}> = ({ book, fadeTo, height }) => {
  const api = useAtomValue(apiAtom);
  const uri = useMemo(
    () => audiobookCoverUrl(api, book, IMAGE_SIZE),
    [api, book],
  );
  if (!uri) return null;
  return (
    <View
      pointerEvents='none'
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden" },
        height ? { bottom: undefined, height } : null,
      ]}
    >
      <Image
        source={{ uri }}
        // Past the edges, where the blur would let the page show through.
        style={{ position: "absolute", inset: -BLUR_RADIUS * 2 }}
        contentFit='cover'
        blurRadius={BLUR_RADIUS}
        cachePolicy='memory-disk'
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0.75)", fadeTo]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};
