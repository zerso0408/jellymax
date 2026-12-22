import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client/models";
import { act, renderHook } from "@testing-library/react-native";
import { stubReactNative } from "@/test-utils/reactNative";
import type { Settings } from "@/utils/atoms/settings";
import { MAX_BITRATE } from "@/utils/bitrate";
import { usePlayOptions } from "./usePlayOptions";

// The choice has its own specs; here what a page keeps of it.
let mockAutoVersion: MediaSourceInfo | undefined;
jest.mock("@/hooks/useAutoVersion", () => ({
  useAutoVersion: (item: BaseItemDto, _: unknown, options: object) => ({
    mediaSource: mockAutoVersion,
    isPending: false,
    chooses:
      !(options as { offline: boolean }).offline &&
      (item?.MediaSources?.length ?? 0) > 1,
  }),
}));

const version = (id: string, audio: number): MediaSourceInfo => ({
  Id: id,
  Name: id,
  DefaultAudioStreamIndex: audio,
  MediaStreams: [
    { Type: "Audio", Index: audio, Language: "eng" },
    { Type: "Audio", Index: audio + 1, Language: "deu" },
  ],
});
const uhd = version("uhd", 1);
const hd = version("hd", 5);
const movie = (sources = [uhd, hd]): BaseItemDto => ({
  Id: "movie",
  Type: "Movie",
  MediaSources: sources,
});
const settings = { defaultBitrate: MAX_BITRATE } as unknown as Settings;

const open = async (item = movie(), offline = false) => {
  const hook = await renderHook(
    (props: { item: BaseItemDto }) =>
      usePlayOptions({
        item: props.item,
        itemWithSources: props.item,
        settings,
        offline,
      }),
    { initialProps: { item } },
  );
  return {
    options: () => hook.result.current.selectedOptions,
    pick: hook.result.current.pickOptions,
    refetch: () => hook.rerender({ item: structuredClone(item) }),
  };
};

beforeEach(() => {
  stubReactNative({ OS: "android", isTV: true });
  mockAutoVersion = hd;
});

test("a menu opened before the version was chosen again changes only what it offers", async () => {
  mockAutoVersion = uhd;
  const { options, pick, refetch } = await open();
  mockAutoVersion = hd;
  await refetch();
  // The callback of the first render, as a TV menu holds it.
  await act(async () => pick((prev) => prev && { ...prev, audioIndex: 6 }));
  expect(options()).toMatchObject({ mediaSource: { Id: "hd" }, audioIndex: 6 });
});

test("a version picked by hand brings its own tracks and drops the saved subtitle", async () => {
  const { options, pick, refetch } = await open();
  await act(async () =>
    pick((prev) => prev && { ...prev, subtitlePath: "file:///saved.srt" }),
  );
  await act(async () => pick((prev) => prev && { ...prev, mediaSource: uhd }));
  await refetch();
  expect(options()).toMatchObject({
    mediaSource: { Id: "uhd" },
    audioIndex: 1,
    subtitlePath: undefined,
  });
});

test("with a single version or offline, the item fetched again brings the defaults back", async () => {
  mockAutoVersion = undefined;
  for (const [item, offline] of [
    [movie([hd]), false],
    [movie([hd, uhd]), true],
  ] as const) {
    const { options, pick, refetch } = await open(item, offline);
    await act(async () => pick((prev) => prev && { ...prev, audioIndex: 6 }));
    expect(options()?.audioIndex).toBe(6);
    await refetch();
    expect(options()?.audioIndex).toBe(5);
  }
});
