import { fireEvent, render, screen } from "@testing-library/react-native";
import NowPlayingScreen from "@/app/(auth)/now-playing";
import { stubReactNative } from "@/test-utils/reactNative";

// The screen is a route: its spec lives here (docs/conventions/testing.md).

jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);
jest.mock(
  "react-native-drax",
  () => jest.requireActual("@/test-utils/drax").draxModule,
);
jest.mock(
  "react-native-awesome-slider",
  () => jest.requireActual("@/test-utils/playerControlsNative").sliderModule,
);
jest.mock("@/modules/system-volume", () => ({
  isSystemVolumeAvailable: () => false,
  getSystemVolumeAsync: async () => 0.5,
  addSystemVolumeListener: () => ({ remove: () => {} }),
  hideSystemVolumeIndicator: () => () => {},
  setSystemVolume: async () => {},
}));
jest.mock("@/modules/mpv-player/src/cast", () => ({
  useRemoteTarget: () => ({ state: "disconnected" }),
}));
jest.mock("@/components/cast/OutputButton", () => ({
  OutputButton: () => null,
}));
jest.mock("@/components/music/MacAirPlayButton", () => ({
  MacAirPlayButton: () => null,
}));
jest.mock("@/components/music/TrackOptionsSheet", () => ({
  TrackOptionsSheet: () => null,
}));
jest.mock("@/components/music/PlaylistPickerSheet", () => ({
  PlaylistPickerSheet: () => null,
}));
jest.mock("@/components/music/CreatePlaylistModal", () => ({
  CreatePlaylistModal: () => null,
}));
jest.mock("@/hooks/useFavorite", () => ({
  useFavorite: () => ({ isFavorite: false, toggleFavorite: jest.fn() }),
}));
jest.mock("@/providers/JellyfinProvider", () =>
  jest
    .requireActual("@/test-utils/jellyfinProvider")
    .makeJellyfinAtomsModule(
      jest.requireActual("@/test-utils/jellyfinApi").makeApi(),
    ),
);

const mockPlayer = {
  currentTrack: { Id: "t1", Name: "First song", Album: "An album" },
  queue: [
    { Id: "t1", Name: "First song" },
    { Id: "t2", Name: "Second song" },
  ],
  queueIndex: 0,
  isPlaying: true,
  isLoading: false,
  progress: 10,
  duration: 100,
  repeatMode: "off",
  shuffleEnabled: false,
  mediaSource: null,
  isTranscoding: false,
  canEditQueue: true,
  stop: jest.fn(),
};
jest.mock("@/providers/MusicPlayerProvider", () => ({
  useMusicPlayer: () => mockPlayer,
}));

const show = async (
  OS: "web" | "android" | "ios",
  width: number,
  isPad = false,
) => {
  stubReactNative({ OS, isPad });
  jest
    .spyOn(require("react-native"), "useWindowDimensions")
    .mockReturnValue({ width, height: 900, scale: 1, fontScale: 1 });
  await render(<NowPlayingScreen />);
};

afterEach(() => jest.restoreAllMocks());

// In a desktop window the phone's layout blew the cover up and pushed the
// controls out of the window.
test("a wide browser window shows the queue beside the controls", async () => {
  await show("web", 1400);

  expect(screen.getByText("Second song")).toBeTruthy();
  // The cover and the words under it wait for the room they have.
  await fireEvent(screen.getByTestId("web-audio-cover-column"), "layout", {
    nativeEvent: { layout: { width: 500, height: 700 } },
  });
  expect(screen.getByText("An album")).toBeTruthy();
  expect(screen.getByRole("button", { name: "music.pause" })).toBeTruthy();
  expect(screen.getByLabelText("cast.output.volume")).toBeTruthy();
  expect(screen.queryByText("Queue (2)")).toBeNull();
});

test.each([1400, 500])("a browser %i wide can end the music", async (width) => {
  mockPlayer.stop.mockClear();
  await show("web", width);

  await fireEvent.press(screen.getByRole("button", { name: "common.stop" }));
  expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
});

test("a phone or Android tablet keeps the queue behind its own tab", async () => {
  await show("android", 1400);

  expect(screen.getByText("Queue (2)")).toBeTruthy();
  expect(screen.queryByText("Second song")).toBeNull();
});

// Closing only folded it into the mini player: the app had no way to end
// the music but a swipe on the mini player.
test("a phone can end the music from the player", async () => {
  mockPlayer.stop.mockClear();
  await show("ios", 402);

  await fireEvent.press(screen.getByRole("button", { name: "common.stop" }));
  expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
});

// On an iPad the phone's player was a sheet with the sides left empty.
test("an iPad shows the queue beside the controls, with its own volume", async () => {
  await show("ios", 1180, true);

  expect(screen.getByText("Second song")).toBeTruthy();
  expect(screen.queryByText("Queue (2)")).toBeNull();
  expect(screen.getByTestId("web-audio-stop")).toBeTruthy();
});
