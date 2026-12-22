import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { itemRouter } from "@/components/common/TouchableItemRouter";

const ROUTE_PREFIX = "/(auth)/(tabs)/(libraries)/";

/**
 * Whether a library opens on the Libraries tab's own page. Music, books and
 * Live TV have screens of their own.
 */
export const opensInLibraryTab = (library: BaseItemDto) =>
  itemRouter(library, "(libraries)") === `${ROUTE_PREFIX}${library.Id}`;
