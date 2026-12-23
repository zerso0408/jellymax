import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { apiAtom } from "@/utils/atoms/api";
import { bookCategory, bookExtension } from "@/utils/books/format";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";

/** A cover's height for its width: books and comics are drawn 2:3. */
export const BOOK_COVER_RATIO = 1.5;

interface Props {
  item: BaseItemDto;
  width: number;
  /** Share read, drawn as a bar along the bottom. */
  progress?: number | null;
  finished?: boolean;
  downloaded?: boolean;
  style?: ViewStyle;
}

/**
 * A book's or comic's cover. One without a cover gets its title on a plain
 * board, with an icon for what it is.
 */
export const BookCover: React.FC<Props> = ({
  item,
  width,
  progress,
  finished,
  downloaded,
  style,
}) => {
  const api = useAtomValue(apiAtom);
  const height = Math.round(width * BOOK_COVER_RATIO);
  const uri = useMemo(
    () => getItemImageUrl(api, item, "primary", { width, height }),
    [api, item, width, height],
  );
  // A cover the server lists but cannot hand out (an e-book whose embedded
  // image it failed to extract) answers an error: the board shows then.
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  const comic = bookCategory(bookExtension(item)) === "comic";
  const radius = Math.max(3, Math.round(width * 0.04));

  return (
    <View
      style={[styles.cover, { width, height, borderRadius: radius }, style]}
    >
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit='cover'
          cachePolicy='memory-disk'
          recyclingKey={item.Id ?? undefined}
          onError={() => setFailed(true)}
        />
      ) : (
        <View style={styles.placeholder}>
          <Ionicons
            name={comic ? "images" : "book"}
            size={Math.max(16, width * 0.22)}
            color={Colors.primaryLight}
          />
          {width >= 90 && (
            <Text
              numberOfLines={3}
              style={[
                styles.placeholderTitle,
                { fontSize: Math.max(11, width * 0.09) },
              ]}
            >
              {item.Name}
            </Text>
          )}
        </View>
      )}
      {downloaded && (
        <View style={styles.downloadedBadge}>
          <Ionicons name='arrow-down' size={11} color='white' />
        </View>
      )}
      {finished ? (
        <View style={styles.finishedBadge}>
          <Ionicons name='checkmark' size={12} color={Colors.onPrimary} />
        </View>
      ) : progress != null && progress > 0 ? (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(progress, 1) * 100}%` },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  cover: {
    overflow: "hidden",
    backgroundColor: "#1f1b2e",
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    gap: 6,
  },
  placeholderTitle: {
    color: "#e5e5e5",
    textAlign: "center",
    fontWeight: "600",
  },
  progressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.primary,
  },
  finishedBadge: {
    position: "absolute",
    right: 6,
    top: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary,
  },
  downloadedBadge: {
    position: "absolute",
    left: 6,
    top: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(34,197,94,0.9)",
  },
});
