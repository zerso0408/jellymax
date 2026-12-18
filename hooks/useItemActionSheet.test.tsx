import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";
import { renderHook } from "@testing-library/react-native";
import { showActionSheetWithOptions } from "@/test-utils/actionSheet";
import { appRouter } from "@/test-utils/stubModules";
import { useItemActionSheet } from "./useItemActionSheet";

type SheetCallback = (selectedIndex?: number) => void | Promise<void>;

const mockShowActionSheet = jest.mocked(
  showActionSheetWithOptions as jest.Mock<
    void,
    [{ options: string[] }, SheetCallback]
  >,
);
const mockMarkAsPlayed = jest.fn(async (_played: boolean) => {});

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock("@/hooks/useMarkAsPlayed", () => ({
  useMarkAsPlayed: () => mockMarkAsPlayed,
}));
jest.mock("@/hooks/useFavorite", () => ({
  useFavorite: () => ({ isFavorite: false, toggleFavorite: () => {} }),
}));
const mockCanDelete = jest.fn((_item: BaseItemDto) => false);
const mockConfirmDelete = jest.fn(async (_item: BaseItemDto) => true);
jest.mock("@/hooks/useDeleteItem", () => ({
  useDeleteItem: () => ({
    canDelete: mockCanDelete,
    confirmDelete: mockConfirmDelete,
  }),
}));
jest.mock("@/providers/DownloadProvider", () => ({
  useDownload: () => ({ deleteFile: () => {} }),
}));
jest.mock(
  "@/providers/OfflineModeProvider",
  () => jest.requireActual("@/test-utils/stubModules").onlineModule,
);

// Hands the "sheet closed" promise back inside an object: returned bare,
// awaiting the render would also wait for a sheet nobody has answered yet.
const present = async (type: BaseItemKind | undefined) => {
  const item: BaseItemDto = { Id: "item-1", Type: type };
  const { result } = await renderHook(() => useItemActionSheet(item));
  return { closed: result.current() };
};

describe("useItemActionSheet", () => {
  beforeEach(() => {
    mockShowActionSheet.mockReset();
    mockMarkAsPlayed.mockClear();
  });

  // Jellyfin 12 (web #8063) lets a folder be marked played, the way a series
  // already could; before this only Movie, Episode and Series opened the sheet.
  test.each<BaseItemKind>([
    "Movie",
    "Episode",
    "Video",
    "Series",
    "Season",
    "BoxSet",
    "Folder",
  ])("offers the played actions for a %s", async (type) => {
    await present(type);

    expect(mockShowActionSheet).toHaveBeenCalledTimes(1);
    expect(mockShowActionSheet.mock.calls[0][0].options).toEqual(
      expect.arrayContaining([
        "common.mark_as_played",
        "common.mark_as_not_played",
      ]),
    );
  });

  test.each<BaseItemKind | undefined>([
    "Person",
    "CollectionFolder",
    "Playlist",
    undefined,
  ])("presents nothing for a %s and resolves at once", async (type) => {
    const { closed } = await present(type);

    await expect(closed).resolves.toBeUndefined();
    expect(mockShowActionSheet).not.toHaveBeenCalled();
  });

  test("marks a folder played through the shared played mutation", async () => {
    const { closed } = await present("Folder");
    await mockShowActionSheet.mock.calls[0][1](0);
    await closed;

    expect(mockMarkAsPlayed).toHaveBeenCalledWith(true);
  });

  test("marks a season unplayed through the shared played mutation", async () => {
    const { closed } = await present("Season");
    await mockShowActionSheet.mock.calls[0][1](1);
    await closed;

    expect(mockMarkAsPlayed).toHaveBeenCalledWith(false);
  });

  // Deleting from the server is for administrators, who the hook names.
  test("offers an administrator the deletion, last before cancel, and asks first", async () => {
    mockCanDelete.mockReturnValueOnce(true);
    const { closed } = await present("Movie");
    const [{ options, destructiveButtonIndex }] = mockShowActionSheet.mock
      .calls[0] as unknown as [
      { options: string[]; destructiveButtonIndex?: number },
    ];

    expect(options).toEqual([
      "common.mark_as_played",
      "common.mark_as_not_played",
      "music.track_options.add_to_favorites",
      "server_admin.metadata",
      "item_card.delete_from_server",
      "common.cancel",
    ]);
    expect(destructiveButtonIndex).toBe(4);

    await mockShowActionSheet.mock.calls[0][1](4);
    await closed;
    expect(mockConfirmDelete).toHaveBeenCalledWith(
      expect.objectContaining({ Id: "item-1" }),
    );
  });

  test("offers no deletion to everyone else", async () => {
    await present("Movie");
    expect(mockShowActionSheet.mock.calls[0][0].options).not.toContain(
      "item_card.delete_from_server",
    );
  });

  describe("as a playlist entry", () => {
    const presentEntry = async (onRemove: (item: BaseItemDto) => void) => {
      const item: BaseItemDto = { Id: "item-1", Type: "Video" };
      const { result } = await renderHook(() =>
        useItemActionSheet(item, onRemove),
      );
      return { item, closed: result.current() };
    };

    test("offers Remove from playlist as the destructive row above Cancel", async () => {
      await presentEntry(jest.fn());

      const [config] = mockShowActionSheet.mock.calls[0];
      expect(config.options.slice(-2)).toEqual([
        "music.track_options.remove_from_playlist",
        "common.cancel",
      ]);
      expect(config).toMatchObject({
        destructiveButtonIndex: config.options.length - 2,
        cancelButtonIndex: config.options.length - 1,
      });
    });

    test("hands the entry to the remove callback", async () => {
      const onRemove = jest.fn();
      const { item, closed } = await presentEntry(onRemove);
      const removeIndex =
        mockShowActionSheet.mock.calls[0][0].options.length - 2;

      await mockShowActionSheet.mock.calls[0][1](removeIndex);
      await closed;

      expect(onRemove).toHaveBeenCalledWith(item);
    });

    test("does not remove on Cancel", async () => {
      const onRemove = jest.fn();
      const { closed } = await presentEntry(onRemove);
      const cancelIndex =
        mockShowActionSheet.mock.calls[0][0].options.length - 1;

      await mockShowActionSheet.mock.calls[0][1](cancelIndex);
      await closed;

      expect(onRemove).not.toHaveBeenCalled();
    });

    test("offers no such row without the callback", async () => {
      await present("Video");

      expect(mockShowActionSheet.mock.calls[0][0].options).not.toContain(
        "music.track_options.remove_from_playlist",
      );
    });
  });
});

test("opens the metadata for whoever may delete the item, nobody else", async () => {
  await present("Movie");
  expect(mockShowActionSheet.mock.calls.at(-1)?.[0].options).not.toContain(
    "server_admin.metadata",
  );

  mockCanDelete.mockReturnValueOnce(true);
  await present("Movie");
  const [{ options }, choose] = mockShowActionSheet.mock.calls.at(-1)!;
  await choose(options.indexOf("server_admin.metadata"));
  expect(appRouter.push).toHaveBeenCalledWith({
    pathname: "/metadata/[itemId]",
    params: { itemId: "item-1" },
  });
});
