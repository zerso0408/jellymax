import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { type ItemTrailer, openRemoteTrailer } from "@/hooks/useItemTrailer";
import { usePlayMedia } from "@/hooks/usePlayMedia";

/** Plays a trailer file in the app's player, and opens a web one's link. */
export const useOpenTrailer = () => {
  const { t } = useTranslation();
  const playMedia = usePlayMedia();

  return useCallback(
    async (trailer: ItemTrailer) => {
      if (trailer.kind === "local") {
        void playMedia(
          {
            itemId: trailer.item.Id!,
            offline: false,
            playbackPositionTicks: 0,
          },
          { item: trailer.item },
        );
        return;
      }
      try {
        await openRemoteTrailer(trailer.url);
      } catch {
        Alert.alert(t("common.no_trailer_available"));
      }
    },
    [t, playMedia],
  );
};
