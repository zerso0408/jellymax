import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client/models";
import { useQueries } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { AUTO_BITRATE_VALUE } from "@/constants/Bitrate";
import { useServerVersion } from "@/hooks/useServerVersion";
import { useCastSession, useRemoteTarget } from "@/modules/mpv-player/src/cast";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { Settings } from "@/utils/atoms/settings";
import type { BitrateRequest } from "@/utils/bitrate";
import { autoBitrateOptions } from "@/utils/jellyfin/autoBitrateOptions";
import {
  autoMediaSource,
  hasVersionChoice,
  versionQuality,
} from "@/utils/jellyfin/autoVersion";
import {
  detectBitrate,
  onDetectionChanged,
} from "@/utils/jellyfin/bitrateTest";
import { getUserItemData } from "@/utils/jellyfin/user-library/getUserItemData";
import { getVersionItemId } from "@/utils/jellyfin/versionItem";

/**
 * The version to preselect for an item with several, see `autoMediaSource`:
 * undefined where the app does not choose. It is chosen again once the
 * connection has been measured, which an item with several versions starts.
 * With a TV connected it is the one for the TV, where Play sends the item.
 *
 * `isPending` while the versions' own resume points are on their way: until
 * then the version being watched is not known.
 */
export const useAutoVersion = (
  item: BaseItemDto | null | undefined,
  settings: Settings | null,
  { offline, quality }: { offline: boolean; quality?: BitrateRequest },
): {
  mediaSource: MediaSourceInfo | undefined;
  isPending: boolean;
  /** The app chooses among this item's versions. */
  chooses: boolean;
} => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const enabled = !offline && hasVersionChoice(item);
  // A target being connected counts: a press waits for it and plays there.
  const { target } = useRemoteTarget();
  const modelName = useCastSession()?.device?.modelName;
  const receiver = useMemo(
    () => target && { id: target.id, kind: target.kind, modelName },
    [target?.id, target?.kind, modelName],
  );
  const serverVersion = useServerVersion({ enabled });

  const alternateIds = enabled
    ? (item?.MediaSources ?? []).flatMap(
        ({ Id }) =>
          getVersionItemId(
            item,
            item?.MediaSources,
            Id,
            serverVersion,
            false,
          ) ?? [],
      )
    : [];
  // The key and request of useVersionItem, which reads the chosen one's.
  const { alternates, isPending } = useQueries({
    queries: alternateIds.map((id) => ({
      queryKey: ["item", id, "version"],
      queryFn: () => getUserItemData({ api, itemId: id, userId: user?.Id }),
      enabled: !!api && !!user?.Id,
    })),
    combine: (results) => ({
      alternates: results.flatMap(({ data }) => data ?? []),
      isPending: results.some(({ isLoading }) => isLoading),
    }),
  });

  const measures =
    enabled &&
    versionQuality(settings, quality, receiver) === AUTO_BITRATE_VALUE;
  const [measured, setMeasured] = useState(0);
  useEffect(() => {
    if (!measures || !api) return;
    let current = true;
    const chooseAgain = () => {
      if (current) setMeasured((count) => count + 1);
    };
    const remove = onDetectionChanged(chooseAgain);
    // A measure still valid is answered at once, and announced to no one. One
    // that fails leaves the choice made without it.
    detectBitrate(api, false, autoBitrateOptions(settings)).then(
      chooseAgain,
      () => {},
    );
    return () => {
      current = false;
      remove();
    };
  }, [measures, api, settings]);

  const mediaSource = useMemo(
    () =>
      enabled
        ? autoMediaSource(item, {
            api,
            settings,
            quality,
            serverVersion,
            alternates,
            receiver,
          })
        : undefined,
    // `measured` stands for the last detection, which autoMediaSource reads.
    [
      enabled,
      item,
      api,
      settings,
      quality,
      serverVersion,
      alternates,
      receiver,
      measured,
    ],
  );

  return { mediaSource, isPending, chooses: enabled };
};
