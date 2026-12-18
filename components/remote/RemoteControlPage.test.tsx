import type { SessionInfoDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { RemoteControlPage } from "@/components/remote/RemoteControlPage";
import { makeApi } from "@/test-utils/jellyfinApi";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { apiAtom, userAtom } from "@/utils/atoms/api";

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  Stack: { Screen: () => null },
}));
jest.mock("react-native-awesome-slider", () => ({ Slider: () => null }));
jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);
jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: () => null,
}));
jest.mock("@/components/common/ItemImage", () => ({ ItemImage: () => null }));
jest.mock("@/utils/atoms/settings", () => ({
  ...jest.requireActual("@/utils/atoms/settings"),
  useSettings: () => ({
    settings: { forwardSkipTime: 30, rewindSkipTime: 10 },
  }),
}));

const SECOND = 10_000_000;
let api: ReturnType<typeof makeApi>;
let session: SessionInfoDto;

const sent = (path: string) =>
  api.mock.history.post.filter(({ url }) => url?.includes(path));
const param = (url: string | undefined, name: string) =>
  new URL(url ?? "", "https://jellyfin.example.com").searchParams.get(name);

beforeEach(() => {
  api = makeApi();
  session = {
    Id: "tv",
    DeviceId: "tv-device",
    DeviceName: "Living room",
    SupportsRemoteControl: true,
    PlayableMediaTypes: ["Video"],
    SupportedCommands: ["Play"],
    NowPlayingItem: {
      Id: "film-1",
      Name: "First film",
      Type: "Movie",
      RunTimeTicks: 6000 * SECOND,
    },
    PlayState: { PositionTicks: 600 * SECOND, IsPaused: true, CanSeek: true },
  };
  api.mock.onGet(/\/Sessions/).reply(() => [200, [session]]);
  api.mock.onGet(/Resume/).reply(200, {
    Items: [{ Id: "film-2", Name: "Second film", Type: "Movie" }],
  });
  api.mock.onGet(/\/UserData/).reply(200, {
    PlaybackPositionTicks: 90 * SECOND,
  });
  api.mock.onPost(/\/Sessions\//).reply(204);
  getDefaultStore().set(apiAtom, api as never);
  getDefaultStore().set(userAtom, { Id: "user-1" } as never);
});

const open = async () => {
  await render(<RemoteControlPage sessionId='tv' />, { wrapper: QueryWrapper });
};

test("resumes, and skips from where the device is", async () => {
  await open();
  await screen.findByText("First film");

  await fireEvent.press(screen.getByLabelText("common.play"));
  await waitFor(() => expect(sent("/Playing/Unpause")).toHaveLength(1));

  await fireEvent.press(screen.getByLabelText("remote.forward_seconds"));
  await waitFor(() => expect(sent("/Playing/Seek")).toHaveLength(1));
  expect(param(sent("/Playing/Seek")[0].url, "seekPositionTicks")).toBe(
    String(630 * SECOND),
  );
});

test("starts another film where it was left", async () => {
  await open();

  await fireEvent.press(await screen.findByText("Second film"));

  await waitFor(() => expect(sent("itemIds=film-2")).toHaveLength(1));
  const { url } = sent("itemIds=film-2")[0];
  expect(param(url, "playCommand")).toBe("PlayNow");
  expect(param(url, "startPositionTicks")).toBe(String(90 * SECOND));
});

// The server starts a series at its first episode, however far the user is.
test("starts a series with the episode to watch next", async () => {
  api.mock.onGet(/\/Items\?/).reply(200, {
    Items: [{ Id: "series-1", Name: "Show", Type: "Series" }],
  });
  api.mock.onGet(/\/Shows\/NextUp/).reply(200, {
    Items: [{ Id: "episode-5", Type: "Episode" }],
  });
  await open();
  await fireEvent.changeText(
    await screen.findByLabelText("remote.search_placeholder"),
    "show",
  );

  await fireEvent.press(await screen.findByText("Show"));

  await waitFor(() => expect(sent("itemIds=episode-5")).toHaveLength(1));
});

test("offers only what the device says it can do", async () => {
  await open();
  await screen.findByText("First film");
  expect(screen.queryByLabelText("remote.mute")).toBeNull();
  expect(screen.queryByLabelText("remote.volume_up")).toBeNull();
});

test("lists titles for a device that plays nothing", async () => {
  session.NowPlayingItem = undefined;
  await open();
  expect(await screen.findByText("remote.nothing_playing")).toBeTruthy();
  expect(await screen.findByText("Second film")).toBeTruthy();
});
