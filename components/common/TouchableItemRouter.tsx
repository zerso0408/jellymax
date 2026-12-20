import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useSegments } from "expo-router";
import { type PropsWithChildren, useCallback } from "react";
import { Platform } from "react-native";
import {
  HoverTouchable,
  type HoverTouchableProps,
} from "@/components/common/HoverTouchable";
import useRouter from "@/hooks/useAppRouter";
import { useOpenBookLibrary } from "@/hooks/useBooks";
import { useItemActionSheet } from "@/hooks/useItemActionSheet";

interface Props extends HoverTouchableProps {
  item: BaseItemDto;
}

/**
 * A `books` library holds e-books, comics, audiobooks or all of them. Its
 * page tells them apart and goes on to the audiobook screens when it holds
 * nothing else. TV reads and plays no books: it keeps the generic library.
 */
export const isBookLibrary = (item: BaseItemDto) =>
  !Platform.isTV && "CollectionType" in item && item.CollectionType === "books";

export const itemRouter = (item: BaseItemDto, from: string) => {
  if ("CollectionType" in item && item.CollectionType === "livetv") {
    return `/(auth)/(tabs)/${from}/livetv`;
  }

  if ("CollectionType" in item && item.CollectionType === "music") {
    return `/(auth)/(tabs)/(libraries)/music/${item.Id}`;
  }

  if (isBookLibrary(item)) {
    return `/(auth)/(tabs)/(libraries)/books/${item.Id}`;
  }

  if (item.Type === "Book" && !Platform.isTV) {
    return `/(auth)/(tabs)/${from}/books/book/${item.Id}`;
  }

  if (item.Type === "Series") {
    return `/(auth)/(tabs)/${from}/series/${item.Id}`;
  }

  if (item.Type === "Season" && Platform.isTV) {
    return `/(auth)/(tabs)/${from}/seasons/${item.Id}`;
  }

  if (item.Type === "Person") {
    return `/(auth)/(tabs)/${from}/persons/${item.Id}`;
  }

  if (item.Type === "Studio") {
    return `/(auth)/(tabs)/${from}/studios/${item.Id}`;
  }

  if (item.Type === "BoxSet") {
    return `/(auth)/(tabs)/${from}/collections/${item.Id}`;
  }

  if (item.Type === "UserView") {
    return `/(auth)/(tabs)/${from}/collections/${item.Id}`;
  }

  if (item.Type === "CollectionFolder") {
    return `/(auth)/(tabs)/(libraries)/${item.Id}`;
  }

  if (item.Type === "Playlist") {
    return `/(auth)/(tabs)/(libraries)/${item.Id}`;
  }

  return `/(auth)/(tabs)/${from}/items/page?id=${item.Id}`;
};

export const getItemNavigation = (item: BaseItemDto, _from: string) => {
  if ("CollectionType" in item && item.CollectionType === "livetv") {
    return {
      pathname: "/livetv" as const,
    };
  }

  if ("CollectionType" in item && item.CollectionType === "music") {
    return {
      pathname: "/music/[libraryId]" as const,
      params: { libraryId: item.Id! },
    };
  }

  if (isBookLibrary(item)) {
    return {
      pathname: "/books/[libraryId]" as const,
      params: { libraryId: item.Id! },
    };
  }

  // An e-book or a comic: its page opens the reader.
  if (item.Type === "Book" && !Platform.isTV) {
    return {
      pathname: "/books/book/[bookId]" as const,
      params: { bookId: item.Id! },
    };
  }

  // One file of a book, which may have more: the book page finds them.
  if (item.Type === "AudioBook" && !Platform.isTV) {
    return {
      pathname: "/audiobooks/book/[bookId]" as const,
      params: { bookId: item.Id! },
    };
  }

  if (item.Type === "Series") {
    return {
      pathname: "/series/[id]" as const,
      params: { id: item.Id! },
    };
  }

  // On TV a season has a page of its own, with its overview and episodes.
  if (item.Type === "Season" && item.Id && Platform.isTV) {
    return {
      pathname: "/seasons/[seasonId]" as const,
      params: { seasonId: item.Id },
    };
  }

  if (item.Type === "Season" && item.SeriesId) {
    return {
      pathname: "/series/[id]" as const,
      params: {
        id: item.SeriesId,
        ...(item.IndexNumber != null && {
          seasonIndex: item.IndexNumber.toString(),
        }),
      },
    };
  }

  if (item.Type === "Person") {
    return {
      pathname: "/persons/[personId]" as const,
      params: { personId: item.Id! },
    };
  }

  if (item.Type === "Studio") {
    return {
      pathname: "/studios/[studioId]" as const,
      params: { studioId: item.Id! },
    };
  }

  if (item.Type === "BoxSet" || item.Type === "UserView") {
    return {
      pathname: "/collections/[collectionId]" as const,
      params: { collectionId: item.Id! },
    };
  }

  if (item.Type === "CollectionFolder") {
    return {
      pathname: "/[libraryId]" as const,
      params: { libraryId: item.Id! },
    };
  }

  // Music types - use shared routes for proper back navigation
  if (item.Type === "MusicArtist") {
    return {
      pathname: "/music/artist/[artistId]" as const,
      params: { artistId: item.Id! },
    };
  }

  if (item.Type === "MusicAlbum") {
    return {
      pathname: "/music/album/[albumId]" as const,
      params: { albumId: item.Id! },
    };
  }

  if (item.Type === "Audio") {
    // Navigate to the album if available, otherwise to the item page
    if (item.AlbumId) {
      return {
        pathname: "/music/album/[albumId]" as const,
        params: { albumId: item.AlbumId },
      };
    }
    return {
      pathname: "/items/page" as const,
      params: { id: item.Id! },
    };
  }

  if (item.Type === "Playlist") {
    // The music playlist screen queues audio streams, so a playlist of movies
    // or episodes played as sound alone. The library page lists the entries
    // and plays them in the video player, as TV does for every playlist.
    if (Platform.isTV || item.MediaType === "Video") {
      return {
        pathname: "/[libraryId]" as const,
        params: { libraryId: item.Id! },
      };
    }
    return {
      pathname: "/music/playlist/[playlistId]" as const,
      params: { playlistId: item.Id! },
    };
  }

  // Default case - items page
  return {
    pathname: "/items/page" as const,
    params: { id: item.Id! },
  };
};

export const TouchableItemRouter: React.FC<PropsWithChildren<Props>> = ({
  item,
  children,
  ...props
}) => {
  const segments = useSegments();
  const router = useRouter();
  const showActionSheet = useItemActionSheet(item);
  const openBookLibrary = useOpenBookLibrary();

  const from = (segments as string[])[2] || "(home)";

  const handlePress = useCallback(() => {
    if (isBookLibrary(item) && item.Id) {
      openBookLibrary(item.Id);
      return;
    }
    // Force music libraries to navigate via the explicit string route.
    // This avoids losing the dynamic [libraryId] param when going through a nested navigator.
    if ("CollectionType" in item && item.CollectionType === "music") {
      router.push(itemRouter(item, from) as any);
      return;
    }

    const navigation = getItemNavigation(item, from);
    router.push(navigation as any);
  }, [from, item, router, openBookLibrary]);

  if (
    from === "(home)" ||
    from === "(search)" ||
    from === "(libraries)" ||
    from === "(more)" ||
    from === "(tv-favorites)" ||
    from === "(tv-watchlists)"
  )
    return (
      <HoverTouchable
        onLongPress={showActionSheet}
        onPress={handlePress}
        {...props}
      >
        {children}
      </HoverTouchable>
    );

  return null;
};
