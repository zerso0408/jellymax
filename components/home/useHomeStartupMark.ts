import { useEffect, useRef } from "react";
import { HOME_READY_LOG_MESSAGE } from "@/constants/Logs";
import { writeInfoLog } from "@/utils/log";
import { readStartupMarks } from "@/utils/startupMarks";

// Once per launch: later visits to Home, a sign-in after a sign-out included,
// are not a start-up and would blur the measurement.
let marked = false;

/** Lets a spec start from a fresh launch. */
export const resetHomeStartupMark = () => {
  marked = false;
};

type StartupTiming = {
  startTime?: number;
  initializeRuntimeStart?: number;
  executeJavaScriptBundleEntryPointStart?: number;
  endTime?: number;
};

// React Native's own start-up marks share performance.now()'s clock. A mark
// it never set reads 0, which would turn the difference into a time since boot.
const since = (now: number, mark: number | undefined) =>
  mark && mark > 0 && mark <= now ? Math.round(now - mark) : undefined;

const readStartupTiming = (): StartupTiming | undefined => {
  try {
    return (performance as { rnStartupTiming?: StartupTiming }).rnStartupTiming;
  } catch {
    // Not every runtime has the native performance module behind it.
    return undefined;
  }
};

/**
 * Writes how long the launch took to reach a usable Home to the local log.
 * `ready` is true once Home renders its rows and the high-priority ones have
 * their items. The time is taken on the frame after that commit, so it is
 * when the rows can be on screen, not when React decided on them.
 */
export const useHomeStartupMark = (
  ready: boolean,
  details?: Record<string, unknown>,
) => {
  // Read when ready turns true; a change to details alone is not a launch.
  const detailsRef = useRef(details);
  detailsRef.current = details;

  useEffect(() => {
    if (!ready || marked) return;
    marked = true;
    requestAnimationFrame(() => {
      const now = performance.now();
      const timing = readStartupTiming();
      const stages = Object.fromEntries(
        Object.entries(readStartupMarks()).map(([stage, at]) => [
          stage,
          since(at, timing?.startTime),
        ]),
      );
      writeInfoLog(HOME_READY_LOG_MESSAGE, {
        ...detailsRef.current,
        stagesSinceAppStartMs: stages,
        sinceAppStartMs: since(now, timing?.startTime),
        sinceRuntimeStartMs: since(now, timing?.initializeRuntimeStart),
        sinceBundleStartMs: since(
          now,
          timing?.executeJavaScriptBundleEntryPointStart,
        ),
        sinceReactReadyMs: since(now, timing?.endTime),
        jsUptimeMs: Math.round(now),
      });
    });
  }, [ready]);
};
