import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { toast } from "sonner-native";
import { SYNCPLAY_END_SLACK_SECONDS } from "@/constants/SyncPlay";
import useRouter from "@/hooks/useAppRouter";
import type {
  MpvOnPlaybackStateChangePayload,
  MpvOnProgressEventPayload,
} from "@/modules";
import { useSyncPlay } from "@/providers/SyncPlayProvider";
import { NativeSyncPlayBufferingReporter } from "@/utils/nativePlayer/syncPlayBuffering";
import { msToTicks } from "@/utils/time";

/** What the group's controls ask for, for everyone in it. */
export interface GroupControls {
  togglePlay(): void;
  play(): void;
  pause(): void;
  /** In ms, as the player screen counts. */
  seek(positionMs: number): void;
  stop(): void;
  next(): void;
  previous(): void;
  hasNext: boolean;
  hasPrevious: boolean;
  /** Plays this item for the group: from its queue, or in place of it. */
  playItem(itemId: string): void;
}

/** The part of the player's ref the group drives. */
interface GroupPlayer {
  play(): Promise<void>;
  pause(): Promise<void>;
  seekTo(seconds: number): Promise<void>;
}

interface Props {
  playerRef: { readonly current: GroupPlayer | null };
  itemId: string;
  offline: boolean;
  /** Where this player starts, in ticks: its position until it has one. */
  startTicks: number;
}

const ignore = () => {};

/**
 * Not `ticksToSeconds`, which rounds down to whole seconds: the group takes a
 * member for ready within half a second of its position only, so a seek that
 * lost its fraction left the others waiting.
 */
export const exactSeconds = (ticks: number) => ticks / 10_000_000;

// A swap (the group's next item, another audio track) unmounts one player page
// and mounts the next. Only the last one closing means the user stopped
// watching.
let mountedPlayers = 0;

/**
 * SyncPlay in the web player, the counterpart of what NativePlayerProvider does
 * for the native one: commands of the group reach the decoder here, the
 * decoder's state goes to the group, and the controls get `group` to send what
 * the user does to the group instead of to the decoder. Does nothing on phones
 * and TV, where a group always plays in the native player.
 *
 * Commands run on the controller's own timers; the decoders here have no
 * scheduler of their own.
 */
export const useWebSyncPlayPlayer = ({
  playerRef,
  itemId,
  offline,
  startTicks,
}: Props) => {
  const sync = useSyncPlay();
  const syncRef = useRef(sync);
  syncRef.current = sync;
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const current = sync.playlist.find(
    (entry) => entry.PlaylistItemId === sync.currentPlaylistItemId,
  );
  const following =
    Platform.OS === "web" &&
    sync.enabled &&
    sync.watching &&
    !offline &&
    current?.ItemId === itemId;
  const followingRef = useRef(following);
  followingRef.current = following;

  const itemIdRef = useRef(itemId);
  itemIdRef.current = itemId;
  const state = useRef({
    position: exactSeconds(startTicks),
    duration: 0,
    isPlaying: false,
    isReady: false,
    isBuffering: true,
    failed: false,
    /** The group paused it, so a pause near the end is not its end. */
    pauseAsked: false,
    /** The group closed this player: the user is still watching along. */
    closedByGroup: false,
  }).current;
  const [ready, setReady] = useState(false);

  // Another item in the same page starts over.
  const loadedItemRef = useRef(itemId);
  if (loadedItemRef.current !== itemId) {
    loadedItemRef.current = itemId;
    Object.assign(state, {
      position: exactSeconds(startTicks),
      duration: 0,
      isPlaying: false,
      isReady: false,
      isBuffering: true,
      failed: false,
    });
  }

  const [buffering] = useState(
    () =>
      new NativeSyncPlayBufferingReporter((stalled) => {
        if (followingRef.current) syncRef.current.notifyBuffering(stalled);
      }),
  );

  useEffect(() => {
    if (Platform.OS !== "web") return;
    mountedPlayers += 1;
    return () => {
      mountedPlayers -= 1;
      buffering.reset();
      if (state.closedByGroup) return;
      // After the commit, when a page that takes over has mounted.
      setTimeout(() => {
        const { enabled, watching, stopWatching } = syncRef.current;
        if (mountedPlayers === 0 && enabled && watching)
          void stopWatching().catch(ignore);
      }, 0);
    };
  }, [buffering, state]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    return sync.registerPlayer({
      getState: () => ({
        itemId: itemIdRef.current,
        positionTicks: msToTicks(state.position * 1000),
        isPlaying: state.isPlaying,
        isReady: state.isReady && !state.failed,
        isBuffering: state.isBuffering,
      }),
      pause: async () => {
        state.pauseAsked = true;
        await playerRef.current?.pause();
      },
      resume: async () => {
        state.pauseAsked = false;
        await playerRef.current?.play();
      },
      seek: async (ticks) => {
        state.position = exactSeconds(ticks);
        await playerRef.current?.seekTo(state.position);
      },
      stop: () => {
        state.closedByGroup = true;
        if (routerRef.current.canGoBack()) routerRef.current.back();
        else routerRef.current.replace("/");
      },
    });
  }, [sync.registerPlayer, playerRef, state]);

  // Thrown out of the group, or a request it refused: the player covers the
  // sheet that would say so.
  const noticedErrorRef = useRef(sync.error);
  const wasFollowingRef = useRef(false);
  useEffect(() => {
    if (
      sync.error &&
      sync.error !== noticedErrorRef.current &&
      (following || wasFollowingRef.current)
    )
      toast.error(sync.error);
    noticedErrorRef.current = sync.error;
    wasFollowingRef.current = following;
  }, [sync.error, following]);

  const onProgress = useCallback(
    ({ position, duration }: MpvOnProgressEventPayload) => {
      state.position = position;
      if (duration > 0) state.duration = duration;
      if (followingRef.current) syncRef.current.notifyProgress();
    },
    [state],
  );

  const onPlaybackState = useCallback(
    (event: MpvOnPlaybackStateChangePayload) => {
      const wasPlaying = state.isPlaying;
      if (event.isReadyToSeek !== undefined)
        state.isReady = event.isReadyToSeek;
      if (event.isLoading !== undefined) state.isBuffering = event.isLoading;
      state.isPlaying = event.isPlaying ?? event.isPaused === false;
      setReady(state.isReady && !state.isBuffering);
      if (!followingRef.current) return;
      const isReady = state.isReady && !state.failed;
      buffering.update(state.isBuffering, isReady);
      // Both engines stop on the last frame and report a pause there.
      if (
        event.isPaused &&
        wasPlaying &&
        !state.pauseAsked &&
        state.duration > 0 &&
        state.position >= state.duration - SYNCPLAY_END_SLACK_SECONDS
      )
        syncRef.current.notifyEnded(
          syncRef.current.currentPlaylistItemId ?? undefined,
        );
    },
    [buffering, state],
  );

  /** A video that broke down holds nobody: unready long enough, it leaves. */
  const onError = useCallback(() => {
    state.failed = true;
    if (followingRef.current) syncRef.current.notifyBuffering(true);
  }, [state]);

  const { hasNext, hasPrevious } = sync;
  const group = useMemo<GroupControls | undefined>(() => {
    if (!following) return undefined;
    // A refused request shows up in `sync.error`.
    const ask = (request: Promise<void>) => void request.catch(ignore);
    return {
      togglePlay: () =>
        ask(
          state.isPlaying
            ? syncRef.current.requestPause()
            : syncRef.current.requestUnpause(),
        ),
      play: () => ask(syncRef.current.requestUnpause()),
      pause: () => ask(syncRef.current.requestPause()),
      seek: (positionMs) =>
        ask(syncRef.current.requestSeek(msToTicks(Math.max(0, positionMs)))),
      stop: () => ask(syncRef.current.requestStop()),
      next: () => ask(syncRef.current.requestNext()),
      previous: () => ask(syncRef.current.requestPrevious()),
      hasNext,
      hasPrevious,
      playItem: (id) => {
        const queued = syncRef.current.playlist.find(
          (entry) => entry.ItemId === id,
        );
        ask(
          queued
            ? syncRef.current.requestPlaylistItem(queued.PlaylistItemId)
            : syncRef.current.playItems([id], 0, 0),
        );
      },
    };
  }, [following, hasNext, hasPrevious, state]);

  return { group, ready, onProgress, onPlaybackState, onError };
};
