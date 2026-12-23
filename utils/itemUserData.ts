import type {
  BaseItemDto,
  UserItemDataDto,
} from "@jellyfin/sdk/lib/generated-client/models";
import type { QueryClient } from "@tanstack/react-query";

/**
 * Shows a change of an item's favorite or watched state at once, in every
 * cached copy of the item. The item's cast is cached under the same prefix as
 * a list: spread as an item it was no list any more, and the cast left the
 * page until the server had answered again.
 */
export const patchCachedUserData = (
  queryClient: QueryClient,
  itemId: string | undefined,
  patch: Partial<UserItemDataDto>,
) => {
  queryClient.setQueriesData<BaseItemDto | unknown[] | null | undefined>(
    { queryKey: ["item", itemId] },
    (old) =>
      !old || Array.isArray(old)
        ? old
        : { ...old, UserData: { Key: "", ...old.UserData, ...patch } },
  );
};
