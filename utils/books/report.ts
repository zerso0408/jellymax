import type { Api } from "@jellyfin/sdk";
import { getUserDataApi } from "@jellyfin/sdk/lib/utils/api";
import {
  type BookPosition,
  isFinishedShare,
  positionToTicks,
} from "@/utils/books/progress";
import { writeToLog } from "@/utils/log";

/**
 * Saves a reader's place on the server. Written straight to the user data,
 * not reported as playback: a book has no run time, and the server's
 * playback stop treats an item with none as played to the end.
 */
export const reportBookProgress = async ({
  api,
  userId,
  itemId,
  position,
  share,
}: {
  api: Api;
  userId: string;
  itemId: string;
  position: BookPosition;
  share: number;
}) => {
  const finished = isFinishedShare(share);
  try {
    await getUserDataApi(api).updateItemUserData({
      itemId,
      userId,
      updateUserItemDataDto: {
        // A finished book starts over next time, as a watched film does.
        PlaybackPositionTicks: finished ? 0 : positionToTicks(position, share),
        LastPlayedDate: new Date().toISOString(),
        ...(finished ? { Played: true } : {}),
      },
    });
    return true;
  } catch (error) {
    // Offline reading: the device keeps the place and the next open sends it.
    writeToLog("WARN", "Saving reading progress failed", {
      itemId,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
};

export const setBookPlayed = async ({
  api,
  userId,
  itemId,
  played,
}: {
  api: Api;
  userId: string;
  itemId: string;
  played: boolean;
}) => {
  const userData = getUserDataApi(api);
  if (played) await userData.markPlayedItem({ itemId, userId });
  else await userData.markUnplayedItem({ itemId, userId });
};
