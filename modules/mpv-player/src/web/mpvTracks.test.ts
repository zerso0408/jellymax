import {
  audioTracksOf,
  mpvHeaderCommands,
  mpvLoadOptions,
  mpvStartOption,
  subtitleTracksOf,
} from "./mpvTracks";

const trackList = [
  { id: 1, type: "video", codec: "hevc", selected: true },
  {
    id: 1,
    type: "audio",
    lang: "eng",
    codec: "eac3",
    "demux-channel-count": 6,
    selected: true,
  },
  { id: 2, type: "audio", lang: "ger", title: "Deutsch" },
  { id: 1, type: "sub", lang: "eng", codec: "subrip", "ff-index": 3 },
  {
    id: 2,
    type: "sub",
    lang: "ger",
    codec: "webvtt",
    external: true,
    "external-filename": "https://jf/Subtitles/4/Stream.vtt",
    selected: true,
  },
];

describe("mpv track lists", () => {
  // The player screen picks a sidecar by the URL it was added with
  // (resolveSubtitleTrack): that field has to come through.
  it("lists subtitles with what identifies them", () => {
    expect(subtitleTracksOf(trackList)).toEqual([
      {
        id: 1,
        lang: "eng",
        codec: "subrip",
        ffIndex: 3,
        title: undefined,
        external: undefined,
        externalFilename: undefined,
        selected: undefined,
      },
      {
        id: 2,
        lang: "ger",
        codec: "webvtt",
        external: true,
        externalFilename: "https://jf/Subtitles/4/Stream.vtt",
        selected: true,
        title: undefined,
        ffIndex: undefined,
      },
    ]);
  });

  it("lists audio with its channels", () => {
    expect(
      audioTracksOf(trackList).map((t) => [t.id, t.lang, t.channels]),
    ).toEqual([
      [1, "eng", 6],
      [2, "ger", undefined],
    ]);
  });

  it("takes no list as an empty one", () => {
    expect(subtitleTracksOf(null)).toEqual([]);
    expect(audioTracksOf(undefined)).toEqual([]);
  });
});

describe("mpv load options", () => {
  // As the Android renderer: a live stream opens where it airs, and mpv's
  // time parser wants a dot whatever the locale.
  it("starts a resumed file at its position and a live one where it airs", () => {
    expect(mpvStartOption({ url: "u", startPosition: 2304.5 })).toBe("2304.50");
    expect(mpvStartOption({ url: "u" })).toBe("0");
    expect(mpvStartOption({ url: "u", startPosition: 90, isLive: true })).toBe(
      "none",
    );
  });

  it("carries the user's cache settings", () => {
    const options = Object.fromEntries(
      mpvLoadOptions({
        url: "u",
        autoplay: false,
        loop: true,
        cacheConfig: {
          enabled: "yes",
          cacheSeconds: 30,
          maxBytes: 150,
          maxBackBytes: 50,
        },
      }),
    );
    expect(options).toEqual({
      start: "0",
      "loop-file": "inf",
      pause: true,
      cache: "yes",
      "cache-secs": 30,
      "demuxer-max-bytes": "150MiB",
      "demuxer-max-back-bytes": "50MiB",
    });
  });

  // One string split a proxy's header value at its comma.
  it("hands each header over on its own", () => {
    expect(
      mpvHeaderCommands({
        Authorization: "MediaBrowser Token=a, b",
        "X-Proxy": "1",
      }),
    ).toEqual([
      ["change-list", "http-header-fields", "clr", ""],
      [
        "change-list",
        "http-header-fields",
        "append",
        "Authorization: MediaBrowser Token=a, b",
      ],
      ["change-list", "http-header-fields", "append", "X-Proxy: 1"],
    ]);
  });
});
