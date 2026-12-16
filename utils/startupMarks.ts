/**
 * Stages of a launch on its way to a usable Home, each kept the first time it
 * is reached. The Home ready log line carries them, so one cold start on a
 * device shows where its time went.
 */
export type StartupStage =
  /** The root layout's imports are evaluated. */
  | "rootLayoutLoaded"
  /** The persisted React Query cache is back in memory. */
  | "cacheRestored"
  /** Home first renders (signed in, past the providers). */
  | "homeMounted"
  /** The user's libraries are known to Home. */
  | "librariesLoaded"
  /** Home knows which rows it shows (the plugin answered, or the app's own). */
  | "rowsKnown"
  /** The first high-priority row finished its request. */
  | "firstRowLoaded";

const marks: Partial<Record<StartupStage, number>> = {};

// The root layout imports this early, so this is close to the launch on the
// wall clock: a query updated before it was restored from the cache.
const LOADED_AT = Date.now();

/** Whether a query's data came from the persisted cache, not this launch. */
export const isFromEarlierLaunch = (updatedAt: number): boolean =>
  updatedAt > 0 && updatedAt < LOADED_AT;

/** Notes the moment a stage is first reached; later calls change nothing. */
export const markStartup = (stage: StartupStage): void => {
  if (marks[stage] === undefined) {
    marks[stage] = performance.now();
  }
};

/** The marks so far, on performance.now()'s clock. */
export const readStartupMarks = (): Readonly<
  Partial<Record<StartupStage, number>>
> => ({ ...marks });

/** Lets a spec start from a fresh launch. */
export const resetStartupMarks = (): void => {
  for (const stage of Object.keys(marks) as StartupStage[]) {
    delete marks[stage];
  }
};

/**
 * A Home row's query key as the start-up log names it, "custom/1/Latest
 * Movies". The leading "home" is the same for every row, and ids are cut to
 * their first 8 characters: the log is exportable, and a row only needs to be
 * told apart from its neighbours.
 */
export const startupRowName = (
  queryKey: readonly (string | number | undefined | null)[],
): string =>
  queryKey
    .slice(1)
    .filter((part) => part !== undefined && part !== null)
    .map((part) => {
      const text = String(part);
      return /^[0-9a-f]{32}$/i.test(text) ? text.slice(0, 8) : text;
    })
    .join("/");
