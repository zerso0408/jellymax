/**
 * The few `expo-file-system/legacy` calls the app makes. Free space answers whatever the
 * `expo-file-system` double's `Paths.availableDiskSpace` reads, so a spec that overrides that
 * getter steers both.
 */
module.exports = {
  getFreeDiskStorageAsync: async (): Promise<number> =>
    // Required lazily so a spec's own override of `Paths` is the one read.
    require("expo-file-system").Paths.availableDiskSpace,
};
