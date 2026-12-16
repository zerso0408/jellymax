import { seerrPosterBadge } from "./posterBadge";
import { MediaStatus } from "./types";

describe("seerrPosterBadge", () => {
  test("the green check for a title in the library", () => {
    expect(seerrPosterBadge(MediaStatus.AVAILABLE)).toEqual({
      kind: "available",
    });
  });

  test("a quiet badge while a title is on its way", () => {
    expect(seerrPosterBadge(MediaStatus.PENDING)).toEqual({
      kind: "glass",
      icon: "time-outline",
    });
    expect(seerrPosterBadge(MediaStatus.PROCESSING)?.kind).toBe("glass");
    expect(seerrPosterBadge(MediaStatus.PARTIALLY_AVAILABLE)).toEqual({
      kind: "glass",
      icon: "checkmark",
    });
  });

  test("nothing for a title Seerr holds nothing for", () => {
    expect(seerrPosterBadge(undefined)).toBeUndefined();
    expect(seerrPosterBadge(MediaStatus.UNKNOWN)).toBeUndefined();
  });
});
