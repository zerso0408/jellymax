import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { Linking, Platform } from "react-native";
import { apiAtom, userAtom } from "@/utils/atoms/api";

/** The trailer an item offers, best first. */
export type ItemTrailer =
  /** A trailer file on the server, played in the app's own player. */
  | { kind: "local"; item: BaseItemDto }
  /** A trailer on the web (YouTube, mostly), opened outside the app. */
  | { kind: "remote"; url: string };

/** The item's first web trailer, as the server's metadata names it. */
export const getRemoteTrailerUrl = (item: BaseItemDto): string | undefined =>
  item.RemoteTrailers?.find((trailer) => !!trailer.Url)?.Url ?? undefined;

/** The video id of a YouTube link, in any of the forms metadata uses. */
export const getYouTubeVideoId = (url: string): string | undefined => {
  const match =
    /youtu\.be\/([\w-]{6,})/i.exec(url) ??
    /youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)([\w-]{6,})/i.exec(
      url,
    );
  return match?.[1];
};

/**
 * Opens a web trailer. An Apple TV has no browser for its https link, so a
 * YouTube one goes to the YouTube app there; a phone opens the link, which
 * the YouTube app takes when it is installed.
 */
export const openRemoteTrailer = async (url: string) => {
  const videoId = Platform.isTV ? getYouTubeVideoId(url) : undefined;
  if (videoId) {
    await Linking.openURL(`youtube://watch/${videoId}`);
    return;
  }
  await Linking.openURL(url);
};

/**
 * The trailer to offer beside an item's Play: a file on the server when it
 * has one, which plays where the film does, otherwise the web trailer its
 * metadata names. Nothing offline, where neither can be reached.
 */
export const useItemTrailer = (
  item: BaseItemDto | null | undefined,
  { offline = false }: { offline?: boolean } = {},
): ItemTrailer | undefined => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const hasLocal = (item?.LocalTrailerCount ?? 0) > 0;

  const { data: localTrailer } = useQuery({
    queryKey: ["local-trailers", item?.Id, user?.Id],
    queryFn: async () =>
      (
        await getLibraryApi(api!).getLocalTrailers({
          itemId: item!.Id!,
          userId: user?.Id,
        })
      ).data[0] ?? null,
    enabled: !offline && hasLocal && !!api && !!item?.Id,
    staleTime: 60 * 60 * 1000,
  });

  if (!item || offline) return undefined;
  if (localTrailer) return { kind: "local", item: localTrailer };
  const url = getRemoteTrailerUrl(item);
  return url ? { kind: "remote", url } : undefined;
};
