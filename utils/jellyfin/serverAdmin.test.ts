import type { SystemStorageDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  canOpenLibrary,
  groupTasksByCategory,
  ratingLimits,
  serverDisks,
  withLibrary,
} from "./serverAdmin";

const folder = (
  Path: string,
  DeviceId: string,
  UsedSpace: number,
  FreeSpace: number,
) => ({ Path, DeviceId, UsedSpace, FreeSpace });

const storage = (over: Partial<SystemStorageDto>) =>
  ({ Libraries: [], ...over }) as SystemStorageDto;

describe("serverDisks", () => {
  test("lists a disk once, with every library on it", () => {
    const disks = serverDisks(
      storage({
        ProgramDataFolder: folder("/config", "ssd", 10, 90),
        CacheFolder: folder("/cache", "ssd", 10, 90),
        Libraries: [
          { Id: "1", Name: "Movies", Folders: [folder("/m", "hdd", 600, 400)] },
          { Id: "2", Name: "Shows", Folders: [folder("/s", "hdd", 600, 400)] },
        ],
      }),
    );

    expect(disks).toEqual([
      {
        id: "/m",
        libraries: ["Movies", "Shows"],
        usedBytes: 600,
        totalBytes: 1000,
      },
      { id: "/config", libraries: [], usedBytes: 10, totalBytes: 100 },
    ]);
  });

  test("takes two bind mounts of one disk for one disk", () => {
    expect(
      serverDisks(
        storage({
          Libraries: [
            { Id: "1", Name: "Movies", Folders: [folder("/m", "/m", 6, 4)] },
            { Id: "2", Name: "Shows", Folders: [folder("/s", "/s", 6, 4)] },
          ],
        }),
      ),
    ).toHaveLength(1);
  });

  // The server answers -1 for a share that is not mounted.
  test("leaves out a folder the server cannot read", () => {
    expect(
      serverDisks(
        storage({
          Libraries: [
            { Id: "1", Name: "Movies", Folders: [folder("/m", "", -1, -1)] },
          ],
        }),
      ),
    ).toEqual([]);
  });
});

test("groups the tasks under their category, in alphabetical order", () => {
  const groups = groupTasksByCategory([
    { Id: "1", Name: "Scan", Category: "Library" },
    { Id: "2", Name: "Clean", Category: "Maintenance" },
    { Id: "3", Name: "Chapters", Category: "Library" },
  ]);

  expect(groups.map((g) => [g.category, g.tasks.map((t) => t.Name)])).toEqual([
    ["Library", ["Chapters", "Scan"]],
    ["Maintenance", ["Clean"]],
  ]);
});

test("offers one limit for the ratings that share a level, lowest first", () => {
  expect(
    ratingLimits([
      { Name: "Unrated" },
      { Name: "FSK-12", RatingScore: { score: 12, subScore: null } },
      { Name: "TV-Y7-FV", RatingScore: { score: 7, subScore: 1 } },
      { Name: "TV-Y7", RatingScore: { score: 7, subScore: 0 } },
      { Name: "12A", RatingScore: { score: 12, subScore: null } },
      // A server before 10.11 sends the value alone.
      { Name: "FSK-0", Value: 0 },
    ]),
  ).toEqual([
    { label: "FSK-0", score: 0, subScore: null },
    { label: "TV-Y7", score: 7, subScore: 0 },
    { label: "TV-Y7-FV", score: 7, subScore: 1 },
    { label: "FSK-12 / 12A", score: 12, subScore: null },
  ]);
});

test("knows a library by its id with and without dashes", () => {
  const policy = {
    AuthenticationProviderId: "",
    PasswordResetProviderId: "",
    EnabledFolders: ["ab-cd"],
  };
  expect(canOpenLibrary(policy, "abcd")).toBe(true);
  expect(withLibrary(policy, "abcd", false)).toEqual([]);
  expect(withLibrary(policy, "ef", true)).toEqual(["ab-cd", "ef"]);
});
