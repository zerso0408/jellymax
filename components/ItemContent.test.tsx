import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client/models";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ItemContent, type SelectedOptions } from "@/components/ItemContent";
import { createPerfWrapper } from "@/test-utils/queryWrapper";
import { stubReactNative } from "@/test-utils/reactNative";

// Decoding is native; the element stays so its renders count.
jest.mock(
  "@/components/common/ServerImage",
  () => jest.requireActual("@/test-utils/serverImage").serverImageModule,
);
// The dropdown is SwiftUI on iOS and a sheet on Android: the double keeps the
// real option building in MediaSourceButton and lays the rows out inline, so
// a scenario can press them as a user would.
jest.mock("@/components/PlatformDropdown", () => {
  const React = jest.requireActual("react");
  const { Text, TouchableOpacity, View } = jest.requireActual("react-native");
  return {
    PlatformDropdown: ({
      groups,
      trigger,
    }: {
      groups: {
        title?: string;
        options: { label: string; onPress?: () => void; disabled?: boolean }[];
      }[];
      trigger: React.ReactNode;
    }) =>
      React.createElement(
        View,
        null,
        trigger,
        ...groups.flatMap((group, groupIndex) =>
          group.options.map((option, optionIndex) =>
            React.createElement(
              TouchableOpacity,
              {
                key: `${groupIndex}-${optionIndex}`,
                testID: `dropdown-option-${option.label}`,
                onPress: option.onPress,
                disabled: option.disabled,
              },
              React.createElement(Text, null, option.label),
            ),
          ),
        ),
      ),
  };
});
jest.mock(
  "@/providers/DownloadProvider",
  () => jest.requireActual("@/test-utils/appProviders").downloadModule,
);
jest.mock(
  "@/providers/GlobalModalProvider",
  () => jest.requireActual("@/test-utils/appProviders").globalModalModule,
);
jest.mock(
  "@/providers/NetworkStatusProvider",
  () => jest.requireActual("@/test-utils/appProviders").networkStatusModule,
);
jest.mock(
  "@/hooks/useNetworkStatus",
  () => jest.requireActual("@/test-utils/appProviders").networkStatusModule,
);
jest.mock(
  "@/providers/JellyfinProvider",
  () =>
    jest.requireActual("@/test-utils/jellyfinProvider").jellyfinProviderModule,
);
jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);
jest.mock("@/providers/NativePlayerProvider", () => ({
  useNativePlayer: () => ({ presentFromRequest: async () => false }),
}));
jest.mock("@/providers/SyncPlayProvider", () => ({
  useSyncPlay: () => ({ enabled: false, playlist: [] }),
}));
// The player presentation is native; the page only asks whether one is up.
jest.mock("@/modules/mpv-player", () => ({
  isNativePlayerPresented: () => false,
}));
// Required unconditionally off TV, but only drawn in the navigation header,
// which a spec without a navigator never renders.
jest.mock("@/components/cast/OutputButton", () => ({
  OutputButton: () => null,
}));
jest.mock("@/hooks/useOrientation", () => ({
  useOrientation: () => ({ isLandscape: false, orientation: 1 }),
}));
jest.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
  impactAsync: () => {},
  notificationAsync: () => {},
  selectionAsync: () => {},
}));
// SyncPlayButton's sheet imports the real drax-backed queue; the double keeps
// the JS-only layout.
jest.mock(
  "react-native-drax",
  () => jest.requireActual("@/test-utils/drax").draxModule,
);
// Color extraction is native; a fixed palette answers instead.
jest.mock("react-native-image-colors", () => ({
  getColors: async () => ({
    platform: "ios",
    detail: "#765432",
    primary: "#abcdef",
  }),
}));

// The item page's Play button is where the player gets its item: what the page
// hands it decides whether the player fetches the item again before it opens.
type PlayButtonProps = {
  item: BaseItemDto;
  selectedOptions: SelectedOptions;
  itemIsComplete?: boolean;
  loadCompleteItem?: () => Promise<BaseItemDto | null>;
};
let mockPlayButtonProps: PlayButtonProps | null = null;
jest.mock("@/components/PlayButton", () => ({
  PlayButton: (props: PlayButtonProps) => {
    mockPlayButtonProps = props;
    return null;
  },
}));
// What the page's own item query answers when something asks for it.
let mockFullItem: BaseItemDto | null = null;
jest.mock("@/hooks/useItemQuery", () => ({
  useItemQueryOptions: () => ({
    queryKey: ["item", "movie-1", "all"],
    queryFn: async () => mockFullItem,
  }),
}));
let mockVersionItem: BaseItemDto | null = null;
jest.mock("@/hooks/useVersionItem", () => ({
  useVersionItemState: (item: BaseItemDto) => ({
    versionItem: mockVersionItem ?? item,
    isPending: false,
  }),
}));

// The choice has its own specs; here what the page makes of it.
let mockAutoVersion: MediaSourceInfo | undefined;
jest.mock("@/hooks/useAutoVersion", () => ({
  useAutoVersion: (item: BaseItemDto | undefined) => ({
    mediaSource: mockAutoVersion,
    isPending: false,
    chooses: (item?.MediaSources?.length ?? 0) > 1,
  }),
}));

const movie: BaseItemDto = {
  Id: "movie-1",
  Name: "The Movie",
  Type: "Movie",
  RunTimeTicks: 100,
  UserData: { PlaybackPositionTicks: 5, Key: "x" },
};
const movieWithSources: BaseItemDto = {
  ...movie,
  MediaSources: [{ Id: "movie-1" }],
  Chapters: [{ Name: "One", StartPositionTicks: 0 }],
};

const renderPage = async (itemWithSources?: BaseItemDto) => {
  const { Wrapper } = createPerfWrapper();
  await render(<ItemContent item={movie} itemWithSources={itemWithSources} />, {
    wrapper: Wrapper,
  });
  if (!mockPlayButtonProps) throw new Error("Play button was not rendered");
  return mockPlayButtonProps;
};

beforeEach(() => {
  mockPlayButtonProps = null;
  mockVersionItem = null;
  mockAutoVersion = undefined;
  mockFullItem = movieWithSources;
});

test("hands the player the full item once the page's full query has loaded", async () => {
  const props = await renderPage(movieWithSources);
  expect(props.itemIsComplete).toBe(true);
  expect(props.item.MediaSources).toEqual(movieWithSources.MediaSources);
  expect(props.item.Chapters).toEqual(movieWithSources.Chapters);
});

test("waits for the page's full query when it has not loaded, instead of leaving a fetch to the player", async () => {
  const props = await renderPage(undefined);
  expect(props.itemIsComplete).toBe(false);
  expect(await props.loadCompleteItem?.()).toEqual(movieWithSources);
});

test("carries the selected version's resume point and runtime onto the full item", async () => {
  mockVersionItem = {
    Id: "movie-1-cut",
    RunTimeTicks: 150,
    UserData: { PlaybackPositionTicks: 77, Key: "y" },
  };
  const expected = {
    Id: "movie-1",
    RunTimeTicks: 150,
    UserData: { PlaybackPositionTicks: 77 },
    MediaSources: movieWithSources.MediaSources,
  };
  const loaded = await renderPage(movieWithSources);
  expect(loaded.itemIsComplete).toBe(true);
  expect(loaded.item).toMatchObject(expected);
  expect(await loaded.loadCompleteItem?.()).toMatchObject(expected);
});

describe.each(["ios", "android", "web"] as const)(
  "an item with several versions, on %s",
  (OS) => {
    const version = (id: string, name: string, audio: number) => ({
      Id: id,
      Name: name,
      DefaultAudioStreamIndex: audio,
      MediaStreams: [{ Type: "Audio" as const, Index: audio, Language: "eng" }],
    });
    const uhd = version("movie-1", "4K", 1);
    const hd = version("movie-1-hd", "1080p", 2);
    const twoVersions = (): BaseItemDto => ({
      ...movie,
      MediaSources: [uhd, hd],
    });

    const renderVersions = async () => {
      const { Wrapper } = createPerfWrapper();
      const page = (item: BaseItemDto) => (
        <ItemContent item={movie} itemWithSources={item} />
      );
      const { rerender } = await render(page(twoVersions()), {
        wrapper: Wrapper,
      });
      return {
        selected: () => mockPlayButtonProps?.selectedOptions,
        /** The page's item fetched again, as it is when the window gets the focus. */
        refetch: () =>
          rerender(page({ ...twoVersions(), DateCreated: "2026-01-01" })),
      };
    };

    // The page's own menu comes first, the download sheet offers the same after.
    const pick = (label: string) =>
      fireEvent.press(screen.getAllByTestId(`dropdown-option-${label}`)[0]);

    beforeEach(() => stubReactNative({ OS }));
    afterEach(() => stubReactNative());

    test("opens on the version chosen for the device, with its own tracks", async () => {
      mockAutoVersion = hd;
      const { selected } = await renderVersions();
      expect(selected()?.mediaSource?.Id).toBe("movie-1-hd");
      expect(selected()?.audioIndex).toBe(2);
    });

    test("keeps the version picked by hand, whatever is chosen or fetched after it", async () => {
      mockAutoVersion = hd;
      const { selected, refetch } = await renderVersions();
      await pick("4K");
      expect(selected()?.mediaSource?.Id).toBe("movie-1");
      expect(selected()?.audioIndex).toBe(1);

      mockAutoVersion = { ...hd };
      await refetch();
      expect(selected()?.mediaSource?.Id).toBe("movie-1");
    });

    test("chooses again for a quality picked by hand, and keeps that quality", async () => {
      mockAutoVersion = uhd;
      const { selected, refetch } = await renderVersions();
      mockAutoVersion = hd;
      await pick("4 Mb/s");
      await refetch();
      expect(selected()?.mediaSource?.Id).toBe("movie-1-hd");
      expect(selected()?.bitrate.key).toBe("4 Mb/s");
    });
  },
);
