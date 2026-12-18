import { useSegments } from "expo-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useActionSheet } from "@/hooks/useActionSheet";
import useRouter from "@/hooks/useAppRouter";
import { useSeerr } from "@/hooks/useSeerr";
import { seerrTabGroup } from "@/utils/seerr/navigation";
import { hasPermission, Permission } from "@/utils/seerr/permissions";
import type {
  MovieDetails,
  MovieResult,
  PersonCreditCast,
  TvDetails,
  TvResult,
} from "@/utils/seerr/types";
import { MediaType } from "@/utils/seerr/types";

export type QuickRequestTitle = {
  item: MovieResult | TvResult | MovieDetails | TvDetails | PersonCreditCast;
  title: string;
  year?: number;
  posterSrc: string;
  mediaType?: MediaType;
  canRequest: boolean;
};

/**
 * Requesting a title from a row, without its page first. A movie for someone with no choice
 * of server or profile goes out at once, as its page's button would send it. A series, whose
 * seasons are picked, or a request with options, opens the page with the request sheet up.
 */
export const useSeerrQuickRequest = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const segments = useSegments();
  const { showActionSheetWithOptions } = useActionSheet();
  const { seerrUser, requestMedia } = useSeerr();

  const openPage = useCallback(
    (title: QuickRequestTitle, autoRequest = false) => {
      const from = seerrTabGroup(segments as string[]);
      if (!from) return;
      router.push({
        pathname: `/(auth)/(tabs)/${from}/seerr/page`,
        // @ts-expect-error the page reads its params loosely, as TouchableSeerrRouter sends them
        params: {
          ...title.item,
          mediaTitle: title.title,
          releaseYear: title.year,
          canRequest: title.canRequest.toString(),
          posterSrc: title.posterSrc,
          mediaType: title.mediaType,
          ...(autoRequest && { autoRequest: "true" }),
        },
      });
    },
    [router, segments],
  );

  const request = useCallback(
    (title: QuickRequestTitle) => {
      const advanced =
        !!seerrUser &&
        hasPermission(
          [Permission.REQUEST_ADVANCED, Permission.MANAGE_REQUESTS],
          seerrUser.permissions,
          { type: "or" },
        );
      if (title.mediaType === MediaType.MOVIE && !advanced) {
        void requestMedia(title.title, {
          mediaId: Number(title.item.id),
          mediaType: MediaType.MOVIE,
        });
        return;
      }
      openPage(title, true);
    },
    [seerrUser, requestMedia, openPage],
  );

  /** The menu a long press on a poster opens. */
  const showMenu = useCallback(
    (title: QuickRequestTitle) => {
      const options = [
        ...(title.canRequest ? [t("seerr.request_button")] : []),
        t("seerr.details"),
        t("common.cancel"),
      ];
      showActionSheetWithOptions(
        {
          title: title.title,
          options,
          cancelButtonIndex: options.length - 1,
        },
        (index) => {
          if (index === undefined || index === options.length - 1) return;
          if (title.canRequest && index === 0) request(title);
          else openPage(title, false);
        },
      );
    },
    [t, showActionSheetWithOptions, request, openPage],
  );

  return { request, showMenu, openPage };
};
