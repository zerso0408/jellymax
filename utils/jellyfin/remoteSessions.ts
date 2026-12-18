import type {
  BaseItemDto,
  SessionInfoDto,
} from "@jellyfin/sdk/lib/generated-client/models";
import { msToTicks } from "@/utils/time";

/**
 * The sessions a phone can be the remote control of: those that take commands
 * and play video, without the phone itself. What plays something comes first,
 * then by name, so the list keeps its order between polls.
 */
export const remoteControlSessions = (
  sessions: SessionInfoDto[],
  ownDeviceId: string | undefined,
): SessionInfoDto[] =>
  sessions
    .filter(
      (session) =>
        !!session.Id &&
        session.SupportsRemoteControl &&
        session.DeviceId !== ownDeviceId &&
        session.PlayableMediaTypes?.includes("Video"),
    )
    .sort(
      (a, b) =>
        Number(!!b.NowPlayingItem) - Number(!!a.NowPlayingItem) ||
        (a.DeviceName ?? "").localeCompare(b.DeviceName ?? "") ||
        (a.Id ?? "").localeCompare(b.Id ?? ""),
    );

/** A title on two lines: an episode under its series, anything else under its year. */
export const remoteTitleLines = (
  item: BaseItemDto,
): { title: string; subtitle: string } => {
  if (item.Type !== "Episode")
    return {
      title: item.Name ?? "",
      subtitle: item.ProductionYear ? String(item.ProductionYear) : "",
    };
  const number =
    item.ParentIndexNumber != null && item.IndexNumber != null
      ? `S${item.ParentIndexNumber}:E${item.IndexNumber}`
      : undefined;
  return {
    title: item.SeriesName ?? item.Name ?? "",
    subtitle: [number, item.SeriesName ? item.Name : undefined]
      .filter(Boolean)
      .join(" · "),
  };
};

/** Where a session was last known to be, and when, on this phone's clock. */
export interface RemotePosition {
  itemId?: string;
  /** What the server said, to tell a new report from the same one again. */
  reportedTicks: number;
  ticks: number;
  at: number;
  paused: boolean;
}

/** A device reports its position only every few seconds: count on in between. */
export const remotePositionTicks = (
  position: RemotePosition,
  now: number,
  runtimeTicks?: number | null,
): number => {
  const ticks = position.paused
    ? position.ticks
    : position.ticks + msToTicks(now - position.at);
  return Math.max(0, runtimeTicks ? Math.min(ticks, runtimeTicks) : ticks);
};

/**
 * The position after another answer of the server. The same report read again
 * says nothing new, so the count goes on, or a seek made here stays.
 */
export const nextRemotePosition = (
  previous: RemotePosition | null,
  session: SessionInfoDto,
  now: number,
): RemotePosition => {
  const itemId = session.NowPlayingItem?.Id;
  const reportedTicks = session.PlayState?.PositionTicks ?? 0;
  const paused = !!session.PlayState?.IsPaused;
  if (
    !previous ||
    previous.itemId !== itemId ||
    previous.reportedTicks !== reportedTicks
  )
    return { itemId, reportedTicks, ticks: reportedTicks, at: now, paused };
  if (previous.paused !== paused)
    return {
      ...previous,
      ticks: remotePositionTicks(previous, now),
      at: now,
      paused,
    };
  return previous;
};
