import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { View, type ViewProps } from "react-native";
import { GenreTags } from "./GenreTags";
import { MoviesTitleHeader } from "./movies/MoviesTitleHeader";
import { Ratings } from "./Ratings";
import { EpisodeTitleHeader } from "./series/EpisodeTitleHeader";

interface Props extends ViewProps {
  item?: BaseItemDto | null;
  /** The file's resolution, dynamic range and sound, beside the ratings. */
  formats?: string[];
  /** "Ends at 22:45", on the year line. */
  endsAt?: string | null;
}

export const ItemHeader: React.FC<Props> = ({
  item,
  formats,
  endsAt,
  ...props
}) => {
  if (!item)
    return (
      <View
        className='flex flex-col space-y-1.5 w-full items-start h-32'
        {...props}
      >
        <View className='w-1/3 h-6 bg-neutral-900 rounded' />
        <View className='w-2/3 h-8 bg-neutral-900 rounded' />
        <View className='w-2/3 h-4 bg-neutral-900 rounded' />
        <View className='w-1/4 h-4 bg-neutral-900 rounded' />
      </View>
    );

  return (
    <View className='flex flex-col' {...props}>
      <View className='flex flex-col' {...props}>
        {/* The trailer is one of the actions under Play. */}
        <Ratings item={item} formats={formats} className='mb-2' />
        {item.Type === "Episode" && (
          <View>
            <EpisodeTitleHeader item={item} endsAt={endsAt} />
            <GenreTags genres={item.Genres!} />
          </View>
        )}
        {item.Type === "Movie" && (
          <View>
            <MoviesTitleHeader item={item} endsAt={endsAt} />
            <GenreTags genres={item.Genres!} />
          </View>
        )}
      </View>
    </View>
  );
};
