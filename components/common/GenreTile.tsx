import { StyleSheet, View } from "react-native";
import {
  HoverTouchable,
  type HoverTouchableProps,
} from "@/components/common/HoverTouchable";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import {
  GENRE_TILE_ASPECT_RATIO,
  GENRE_TILE_FONT_RATIO,
  GENRE_TILE_SHADE,
} from "@/constants/Values";

/**
 * A genre to browse by: its name large over its picture, which is darkened so
 * that the name is what one sees first.
 */
export const GenreTile: React.FC<
  Pick<HoverTouchableProps, "onPress"> & {
    title: string;
    imageUrl?: string | null;
    width: number;
  }
> = ({ title, imageUrl, width, onPress }) => (
  <HoverTouchable
    onPress={onPress}
    accessibilityRole='button'
    accessibilityLabel={title}
    style={{ width }}
  >
    <View
      className='rounded-xl overflow-hidden bg-neutral-800 items-center justify-center'
      style={{ width, aspectRatio: GENRE_TILE_ASPECT_RATIO }}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          cachePolicy='memory-disk'
          contentFit='cover'
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: GENRE_TILE_SHADE }]}
      />
      <Text
        // A single long word ("Dokumentarfilm") shrinks rather than breaks.
        numberOfLines={/\s/.test(title.trim()) ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={{
          fontSize: Math.round(width * GENRE_TILE_FONT_RATIO),
          fontWeight: "800",
          textAlign: "center",
          paddingHorizontal: 8,
        }}
      >
        {title}
      </Text>
    </View>
  </HoverTouchable>
);
