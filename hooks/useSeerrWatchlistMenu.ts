import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { toast } from "sonner-native";
import { useActionSheet } from "@/hooks/useActionSheet";
import { usePlaybackManager } from "@/hooks/usePlaybackManager";
import { useInvalidatePlaybackProgressCache } from "@/hooks/useRevalidatePlaybackProgressCache";
import {
  jellyfinIdOf,
  useRemoveFromSeerrWatchlist,
  type WatchlistTitle,
} from "@/hooks/useSeerrWatchlist";
import { useTVOptionModal } from "@/hooks/useTVOptionModal";
import { titleOf } from "@/utils/seerr/media";

type MenuAction = "watched" | "remove";

/**
 * The long-press menu of a title on the watchlist: "Already watched" marks
 * what the library has as played and takes it off the list, "Remove" only
 * takes it off. The phone shows it as an action sheet, the TV as its option
 * modal; a plain press still opens the title.
 */
export const useSeerrWatchlistMenu = () => {
  const { t } = useTranslation();
  const { showActionSheetWithOptions } = useActionSheet();
  const { showOptions } = useTVOptionModal();
  const { markItemPlayed } = usePlaybackManager();
  const invalidateProgress = useInvalidatePlaybackProgressCache();
  const remove = useRemoveFromSeerrWatchlist();

  const run = useCallback(
    async (title: WatchlistTitle, action: MenuAction) => {
      if (action === "remove") {
        await remove(title.entry);
        return;
      }
      const jellyfinId = jellyfinIdOf(title);
      if (jellyfinId) {
        try {
          await markItemPlayed(jellyfinId);
          await invalidateProgress();
        } catch {
          toast.error(t("watchlists.toasts.mark_watched_failed"));
          return;
        }
      }
      if (await remove(title.entry, { quiet: true })) {
        toast.success(t("watchlists.toasts.marked_watched"));
      } else {
        toast.error(t("watchlists.toasts.remove_failed"));
      }
    },
    [remove, markItemPlayed, invalidateProgress, t],
  );

  return useCallback(
    (title: WatchlistTitle) => {
      const name =
        (title.details && titleOf(title.details)) || title.entry.title || "";
      const actions: { action: MenuAction; label: string }[] = [
        { action: "watched", label: t("watchlists.menu_watched") },
        { action: "remove", label: t("watchlists.remove_from_watchlist") },
      ];

      if (Platform.isTV) {
        showOptions<MenuAction>({
          title: name,
          options: actions.map(({ action, label }) => ({
            label,
            value: action,
            selected: false,
          })),
          onSelect: (action) => void run(title, action),
        });
        return;
      }

      showActionSheetWithOptions(
        {
          title: name,
          options: [
            ...actions.map(({ label }) => label),
            t("watchlists.cancel_button"),
          ],
          destructiveButtonIndex: 1,
          cancelButtonIndex: actions.length,
        },
        (index) => {
          const chosen = index === undefined ? undefined : actions[index];
          if (chosen) void run(title, chosen.action);
        },
      );
    },
    [showActionSheetWithOptions, showOptions, run, t],
  );
};
