import { router } from "expo-router";
import { useEffect } from "react";
import {
  type PlayRequest,
  toDirectPlayerQuery,
} from "@/utils/nativePlayer/playRequest";

// A count and not a flag: one player page hands over to the next, and the
// first to leave must not clear it for both.
let openPages = 0;

/** Marks the player page as open for as long as the caller is mounted. */
export const usePlayerPageOpen = () => {
  useEffect(() => {
    openPages += 1;
    return () => {
      openPages -= 1;
    };
  }, []);
};

/**
 * Opens the player page on what another client asked for. A page that already
 * plays gives way to it: pushing a second one left the first mounted under it,
 * two players running at once.
 */
export const openDirectPlayer = (request: PlayRequest) => {
  const href =
    `/(auth)/player/direct-player?${toDirectPlayerQuery(request)}` as const;
  if (openPages > 0) router.replace(href as any);
  else router.push(href as any);
};
