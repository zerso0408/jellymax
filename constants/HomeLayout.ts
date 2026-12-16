/**
 * The space above each row of the phone home. Each row carries its own, so a
 * row hidden because it is empty (a seasonal row out of its season) takes its
 * space with it: spacing between wrappers left one gap per hidden row.
 */
export const HOME_ROW_SPACING = 16;

// The plugin's first rows that load before the rest of the phone home asks
// for its own; seasonal rows do not count (see customSectionPriorities).
export const HIGH_PRIORITY_CUSTOM_SECTIONS = 2;
