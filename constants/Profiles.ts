/**
 * MMKV key of the start profile choice of each server, a JSON object from the
 * server address to its `StartProfileChoice` (utils/startProfile.ts).
 */
export const START_PROFILE_STORAGE_KEY = "START_PROFILE";

/** The profile picker over the home, at launch and from the home header. */
export const PROFILE_SELECT_ROUTE = "/(auth)/profile-select";

/**
 * Adding a profile over the picker on a device: a sheet of its own, as the
 * picker covers the tabs and their add-profile page.
 */
export const PROFILE_ADD_ROUTE = "/(auth)/profile-add";
