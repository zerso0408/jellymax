import type { Ionicons } from "@expo/vector-icons";
import type {
  BaseItemDto,
  CollectionType,
} from "@jellyfin/sdk/lib/generated-client/models";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const ICONS: Partial<Record<CollectionType, IconName>> = {
  movies: "film-outline",
  tvshows: "tv-outline",
  music: "musical-notes-outline",
  books: "book-outline",
  homevideos: "videocam-outline",
  boxsets: "albums-outline",
  playlists: "list-outline",
  livetv: "radio-outline",
  musicvideos: "musical-notes-outline",
  photos: "images-outline",
};

/** A library's icon in the Libraries tab's bar and sidebar, by what it holds. */
export const libraryIcon = (library: BaseItemDto): IconName =>
  (library.CollectionType && ICONS[library.CollectionType]) || "folder-outline";
