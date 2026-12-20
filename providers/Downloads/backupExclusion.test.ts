import { DOCUMENTS } from "@/test-utils/fileSystem";
import { stubReactNative } from "@/test-utils/reactNative";
import type { DownloadedItem } from "./types";

stubReactNative({ OS: "ios", isTV: false });
const mockExcludeFromBackup = jest.fn((_path: string) => true);
jest.mock("@/modules", () => ({
  BackgroundDownloader: {
    excludeFromBackup: (path: string) => mockExcludeFromBackup(path),
  },
}));

// backupExclusion.ts reads Platform when it loads, so it is required after the stub above.
const { excludeDownloadsFromBackup } =
  require("./backupExclusion") as typeof import("./backupExclusion");

const downloaded = (extra: Partial<DownloadedItem>): DownloadedItem =>
  ({
    item: { Id: "movie-1" },
    videoFilePath: `${DOCUMENTS}/movie-1.mp4`,
    ...extra,
  }) as DownloadedItem;

beforeEach(() => mockExcludeFromBackup.mockClear());

// Upstream #1407: downloads live in Documents, which iOS backs up to iCloud.
// Completed downloads are excluded natively; this sweep catches the ones
// downloaded before that, and what the app writes itself.
describe("excludeDownloadsFromBackup", () => {
  test("excludes every downloaded video and its trickplay images", () => {
    excludeDownloadsFromBackup([
      downloaded({
        trickPlayData: { path: `${DOCUMENTS}/movie-1_trickplay`, size: 1 },
      }),
      downloaded({
        item: { Id: "ep-1" },
        videoFilePath: `${DOCUMENTS}/ep-1.mkv`,
      }),
    ]);
    const paths = mockExcludeFromBackup.mock.calls.map(([path]) => path);
    expect(paths).toEqual(
      expect.arrayContaining([
        `${DOCUMENTS}/movie-1.mp4`,
        `${DOCUMENTS}/movie-1_trickplay`,
        `${DOCUMENTS}/ep-1.mkv`,
      ]),
    );
  });

  test("excludes the folders of downloaded books and music", () => {
    excludeDownloadsFromBackup([]);
    const paths = mockExcludeFromBackup.mock.calls.map(([path]) => path);
    expect(paths).toEqual(
      expect.arrayContaining([
        `${DOCUMENTS}/books/`,
        `${DOCUMENTS}/streamyfin-audio/`,
      ]),
    );
  });

  test("goes on past a path the native side cannot exclude", () => {
    mockExcludeFromBackup.mockImplementationOnce(() => {
      throw new Error("native");
    });
    expect(() =>
      excludeDownloadsFromBackup([
        downloaded({}),
        downloaded({ videoFilePath: `${DOCUMENTS}/b.mp4` }),
      ]),
    ).not.toThrow();
    expect(mockExcludeFromBackup).toHaveBeenCalledWith(`${DOCUMENTS}/b.mp4`);
  });
});
