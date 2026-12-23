let segments: readonly string[] = [];

/** Kept by `CurrentTabNote`, the one component that follows the route for it. */
export const noteSegments = (current: readonly string[]) => {
  segments = current;
};

/**
 * The tab group on screen, for a handler to ask when it runs. `useSegments`
 * answers the same, but renders its component again on every navigation: read in
 * each row and poster, one tab switch drew every poster of every open page
 * again, some hundred milliseconds in which nothing moved.
 */
export const currentTab = (): string => segments[2] || "(home)";
