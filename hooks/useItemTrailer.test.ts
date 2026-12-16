import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { Linking, Platform } from "react-native";
import {
  getRemoteTrailerUrl,
  getYouTubeVideoId,
  openRemoteTrailer,
} from "./useItemTrailer";

const setTV = (isTV: boolean) =>
  Object.defineProperty(Platform, "isTV", { value: isTV, configurable: true });

describe("getRemoteTrailerUrl", () => {
  test("takes the first trailer that has a link", () => {
    const item: BaseItemDto = {
      RemoteTrailers: [{ Name: "Teaser" }, { Url: "https://youtu.be/abc123" }],
    };
    expect(getRemoteTrailerUrl(item)).toBe("https://youtu.be/abc123");
  });

  test("is undefined for an item without one", () => {
    expect(getRemoteTrailerUrl({})).toBeUndefined();
  });
});

describe("getYouTubeVideoId", () => {
  test.each([
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  ])("reads the id from %s", (url) => {
    expect(getYouTubeVideoId(url)).toBe("dQw4w9WgXcQ");
  });

  test("is undefined for another site", () => {
    expect(getYouTubeVideoId("https://vimeo.com/123456")).toBeUndefined();
  });
});

// An Apple TV has no browser: its https link opened nothing.
describe("openRemoteTrailer", () => {
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  afterEach(() => {
    openURL.mockClear();
    setTV(false);
  });

  test("sends a YouTube trailer to the YouTube app on TV", async () => {
    setTV(true);
    await openRemoteTrailer("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(openURL).toHaveBeenCalledWith("youtube://watch/dQw4w9WgXcQ");
  });

  test("opens the link itself on a phone", async () => {
    setTV(false);
    await openRemoteTrailer("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(openURL).toHaveBeenCalledWith(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    );
  });
});
