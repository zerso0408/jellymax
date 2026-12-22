import { fireEvent, render, screen } from "@testing-library/react-native";
import { stubReactNative } from "@/test-utils/reactNative";
import { WebControlBar } from "./WebControlBar";

jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }));
jest.mock("@/components/Loader", () => ({ Loader: () => null }));
jest.mock("@/components/syncplay/SyncPlayPlayerButton", () => {
  const { View } = jest.requireActual("react-native");
  return { SyncPlayPlayerButton: () => <View testID='group' /> };
});
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { rewindSkipTime: 15, forwardSkipTime: 30 },
  }),
}));
jest.mock("./WebVolumeControl", () => ({ WebVolumeControl: () => null }));
jest.mock("./dropdown/DropdownView", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ section }: { section: string }) => (
      <View testID={`menu-${section}`} />
    ),
  };
});
jest.mock("./WebEpisodePanel", () => {
  const { Pressable } = jest.requireActual("react-native");
  return {
    WebEpisodePanel: ({ onPick }: any) => (
      <Pressable testID='panel' onPress={() => onPick({ Id: "ep2" })} />
    ),
  };
});

const globals = globalThis as any;
const originals = { document: globals.document, add: globals.addEventListener };
beforeAll(() => {
  stubReactNative({ OS: "web" });
  globals.document = {
    addEventListener: () => {},
    removeEventListener: () => {},
    fullscreenElement: null,
    pictureInPictureEnabled: true,
  };
  globals.window.addEventListener = () => {};
  globals.window.removeEventListener = () => {};
});
afterAll(() => {
  globals.document = originals.document;
  globals.window.addEventListener = originals.add;
});

const props = () => ({
  item: { Id: "ep1", Type: "Episode" as const },
  isPlaying: true,
  togglePlay: jest.fn(),
  currentTime: 60_000,
  durationMs: 1_440_000,
  remainingTime: 1_380_000,
  onSkipBackward: jest.fn(),
  onSkipForward: jest.fn(),
  onPickEpisode: jest.fn(),
  inGroup: false,
  isZoomedToFill: false,
  playbackSpeed: 1,
  subtitleDelay: 0,
  showTechnicalInfo: false,
});

test("plays, pauses and skips from the bar", async () => {
  const p = props();
  await render(<WebControlBar {...p} />);

  await fireEvent.press(screen.getByLabelText("music.pause"));
  expect(p.togglePlay).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText(/remote\.back_seconds/));
  expect(p.onSkipBackward).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText(/remote\.forward_seconds/));
  expect(p.onSkipForward).toHaveBeenCalledTimes(1);
});

test("gives quality, audio, subtitles and the rest an icon each", async () => {
  await render(<WebControlBar {...props()} />);
  for (const section of ["quality", "audio", "subtitles", "more"]) {
    expect(screen.getByTestId(`menu-${section}`)).toBeTruthy();
  }
});

test("opens the series' episodes and plays the one picked", async () => {
  const p = props();
  await render(<WebControlBar {...p} />);
  expect(screen.queryByTestId("panel")).toBeNull();

  await fireEvent.press(screen.getByTestId("web-player-episodes"));
  await fireEvent.press(screen.getByTestId("panel"));
  expect(p.onPickEpisode).toHaveBeenCalledWith({ Id: "ep2" });
});

test("a film without neighbours or chapters shows no buttons for them", async () => {
  await render(
    <WebControlBar {...props()} item={{ Id: "film", Type: "Movie" }} />,
  );
  expect(screen.queryByTestId("web-player-episodes")).toBeNull();
  expect(screen.queryByLabelText("remote.next")).toBeNull();
  expect(screen.queryByLabelText("chapters.title")).toBeNull();
  expect(screen.queryByTestId("group")).toBeNull();
});

test("the last episode keeps its next button, switched off", async () => {
  const onPreviousItem = jest.fn();
  await render(<WebControlBar {...props()} onPreviousItem={onPreviousItem} />);

  expect(screen.getByLabelText("remote.next")).toBeDisabled();
  await fireEvent.press(screen.getByLabelText("remote.previous"));
  expect(onPreviousItem).toHaveBeenCalledTimes(1);
});
