import type {
  FolderStorageDto,
  ParentalRating,
  SystemStorageDto,
  TaskInfo,
  UserPolicy,
} from "@jellyfin/sdk/lib/generated-client/models";

export interface ServerDisk {
  /** A path on the disk, which tells it from the others. */
  id: string;
  /** The libraries on it, empty for a disk that only holds the server's data. */
  libraries: string[];
  usedBytes: number;
  totalBytes: number;
}

const isSameDisk = (a: FolderStorageDto, b: FolderStorageDto): boolean =>
  (!!a.DeviceId && a.DeviceId === b.DeviceId) ||
  // Two bind mounts of one disk into a container have a device id each, but
  // agree to the byte on what is used and free.
  (a.FreeSpace === b.FreeSpace && a.UsedSpace === b.UsedSpace);

/**
 * The server's disks, from the folders it reports: several folders sit on one
 * disk, and each reports the space of the whole disk, so listing the folders
 * would count it again for each of them.
 */
export const serverDisks = (storage: SystemStorageDto): ServerDisk[] => {
  const disks: { folder: FolderStorageDto; libraries: string[] }[] = [];

  const add = (
    folder: FolderStorageDto | null | undefined,
    library?: string,
  ) => {
    // The server answers -1 for a folder it cannot read, an unmounted share.
    if (!folder || (folder.FreeSpace ?? -1) < 0 || (folder.UsedSpace ?? -1) < 0)
      return;
    let disk = disks.find((known) => isSameDisk(known.folder, folder));
    if (!disk) {
      disk = { folder, libraries: [] };
      disks.push(disk);
    }
    if (library && !disk.libraries.includes(library)) {
      disk.libraries.push(library);
    }
  };

  for (const library of storage.Libraries ?? []) {
    for (const folder of library.Folders ?? []) add(folder, library.Name);
  }
  add(storage.ProgramDataFolder);
  add(storage.CacheFolder);
  add(storage.TranscodingTempFolder);

  return disks
    .map(({ folder, libraries }) => ({
      id: folder.Path,
      libraries,
      usedBytes: folder.UsedSpace ?? 0,
      totalBytes: (folder.UsedSpace ?? 0) + (folder.FreeSpace ?? 0),
    }))
    .filter((disk) => disk.totalBytes > 0);
};

export const isTaskActive = (task: TaskInfo): boolean =>
  task.State === "Running" || task.State === "Cancelling";

export interface TaskGroup {
  category: string;
  tasks: TaskInfo[];
}

/** The tasks under the server's own categories, both in alphabetical order. */
export const groupTasksByCategory = (tasks: TaskInfo[]): TaskGroup[] => {
  const groups = new Map<string, TaskInfo[]>();
  for (const task of tasks) {
    const category = task.Category ?? "";
    groups.set(category, [...(groups.get(category) ?? []), task]);
  }
  return [...groups]
    .map(([category, grouped]) => ({
      category,
      tasks: grouped.sort((a, b) => (a.Name ?? "").localeCompare(b.Name ?? "")),
    }))
    .sort((a, b) => a.category.localeCompare(b.category));
};

/** A date the server sent, as the server pages show it. */
export const formatServerDate = (date: string, language: string): string =>
  new Date(date).toLocaleString(language, {
    dateStyle: "medium",
    timeStyle: "short",
  });

export interface RatingLimit {
  /** Every rating at this level, "FSK-12 / PG-13". */
  label: string;
  score: number;
  subScore: number | null;
}

/**
 * The limits a user can be given, lowest first: the server lists each rating
 * of each system, and several stand for the same limit.
 */
export const ratingLimits = (ratings: ParentalRating[]): RatingLimit[] => {
  const limits = new Map<string, RatingLimit & { names: string[] }>();
  for (const rating of ratings) {
    // Servers before 10.11 have the plain value only. "Unrated" has neither.
    const score = rating.RatingScore?.score ?? rating.Value;
    if (score === null || score === undefined || !rating.Name) continue;
    const subScore = rating.RatingScore?.subScore ?? null;
    const key = `${score}:${subScore}`;
    const names = [...(limits.get(key)?.names ?? []), rating.Name];
    limits.set(key, { names, label: names.join(" / "), score, subScore });
  }
  return [...limits.values()]
    .sort((a, b) => a.score - b.score || (a.subScore ?? 0) - (b.subScore ?? 0))
    .map(({ label, score, subScore }) => ({ label, score, subScore }));
};

/** Server ids come with and without dashes. */
const plainId = (id: string) => id.replace(/-/g, "").toLowerCase();

export const canOpenLibrary = (
  policy: UserPolicy | undefined,
  libraryId: string,
): boolean =>
  !!policy?.EnableAllFolders ||
  !!policy?.EnabledFolders?.some((id) => plainId(id) === plainId(libraryId));

/** The folders of a policy after giving or taking one library. */
export const withLibrary = (
  policy: UserPolicy,
  libraryId: string,
  allowed: boolean,
): string[] => {
  const others = (policy.EnabledFolders ?? []).filter(
    (id) => plainId(id) !== plainId(libraryId),
  );
  return allowed ? [...others, libraryId] : others;
};
