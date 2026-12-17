import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { toast } from "sonner-native";
import useRouter from "@/hooks/useAppRouter";
import { useInvalidateBook } from "@/hooks/useBooks";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useSettings } from "@/utils/atoms/settings";
import { ensureBookFile } from "@/utils/books/files";
import { bookExtension, bookFormatLabel } from "@/utils/books/format";
import { bookAccountKey, clearBookProgress } from "@/utils/books/progress";
import { setBookPlayed } from "@/utils/books/report";
import {
  canSendToKindle,
  sendToKindle,
  shareBookFile,
} from "@/utils/books/send";
import { logAndCaptureError } from "@/utils/log";

/**
 * What a book's page and menu offer besides reading: sharing it with
 * another app, mailing it to a Kindle, marking it read.
 */
export const useBookActions = (item: BaseItemDto | null | undefined) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();
  const invalidate = useInvalidateBook();
  const [busy, setBusy] = useState<"kindle" | "share" | null>(null);

  const openReader = useCallback(() => {
    if (!item?.Id) return;
    router.push({ pathname: "/reader", params: { itemId: item.Id } });
  }, [item?.Id, router]);

  const share = useCallback(async () => {
    if (!item) return;
    setBusy("share");
    try {
      const file = await ensureBookFile(api, item);
      const shared = await shareBookFile(item, file);
      if (!shared) toast.error(t("books.share_unavailable"));
    } catch (error) {
      logAndCaptureError("Sharing a book failed", error);
      toast.error(t("books.prepare_failed"));
    } finally {
      setBusy(null);
    }
  }, [api, item, t]);

  const kindle = useCallback(async () => {
    if (!item) return;
    if (!canSendToKindle(item)) {
      Alert.alert(
        t("books.kindle.unsupported_title"),
        t("books.kindle.unsupported", {
          format: bookFormatLabel(bookExtension(item)) ?? "?",
        }),
        [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("books.open_in"), onPress: () => void share() },
        ],
      );
      return;
    }
    if (!settings.kindleEmail.trim()) {
      Alert.alert(
        t("books.kindle.no_address_title"),
        t("books.kindle.no_address"),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("books.kindle.open_settings"),
            onPress: () =>
              router.push("/(auth)/(tabs)/(more)/settings/books/page"),
          },
        ],
      );
      return;
    }
    setBusy("kindle");
    try {
      const file = await ensureBookFile(api, item);
      const result = await sendToKindle({
        item,
        file,
        address: settings.kindleEmail,
        subject: item.Name ?? t("books.title"),
      });
      if (result === "no-mail-app") {
        Alert.alert(
          t("books.kindle.no_mail_app_title"),
          t("books.kindle.no_mail_app"),
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("books.open_in"), onPress: () => void share() },
          ],
        );
      } else if (result === "no-address") {
        toast.error(t("books.settings.kindle_invalid"));
      } else if (result === "sent") {
        toast.success(t("books.kindle.handed_over"));
      }
    } catch (error) {
      logAndCaptureError("Sending a book to Kindle failed", error);
      toast.error(t("books.prepare_failed"));
    } finally {
      setBusy(null);
    }
  }, [api, item, router, settings.kindleEmail, share, t]);

  const setFinished = useCallback(
    async (finished: boolean) => {
      if (!api || !user?.Id || !item?.Id) return;
      try {
        await setBookPlayed({
          api,
          userId: user.Id,
          itemId: item.Id,
          played: finished,
        });
        // Read again from the start: the device's place goes with it.
        clearBookProgress(bookAccountKey(user), item.Id);
        invalidate(item.Id);
      } catch (error) {
        logAndCaptureError("Marking a book failed", error);
        toast.error(t("books.mark_failed"));
      }
    },
    [api, user, item?.Id, invalidate, t],
  );

  return { openReader, share, kindle, setFinished, busy };
};
