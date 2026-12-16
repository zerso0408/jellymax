import type { Profile } from "@/utils/profiles";
import {
  getStartProfileChoice,
  setStartProfileChoice,
  startAction,
} from "./startProfile";

const profile = (
  userId: string,
  overrides: Partial<Profile> = {},
): Profile => ({
  userId,
  name: userId,
  security: "none",
  current: false,
  saved: true,
  ...overrides,
});

const MAX = profile("max", { current: true });
const KIDS = profile("kids");
const GUEST = profile("guest", { security: "pin" });

describe("startAction", () => {
  it("does nothing with a single profile", () => {
    expect(startAction({ mode: "ask" }, [MAX], false)).toEqual({
      kind: "none",
    });
  });

  it("shows the picker when asked to", () => {
    expect(startAction({ mode: "ask" }, [MAX, KIDS], false)).toEqual({
      kind: "ask",
    });
  });

  it("goes on with the profile used last", () => {
    expect(startAction({ mode: "last" }, [MAX, KIDS], false)).toEqual({
      kind: "none",
    });
  });

  it("opens the chosen profile", () => {
    expect(
      startAction({ mode: "profile", userId: "kids" }, [MAX, KIDS], false),
    ).toEqual({ kind: "switch", userId: "kids" });
  });

  it("does nothing when the chosen profile is open already", () => {
    expect(
      startAction({ mode: "profile", userId: "max" }, [MAX, KIDS], false),
    ).toEqual({ kind: "none" });
  });

  it("asks for a chosen profile behind a PIN rather than opening it", () => {
    expect(
      startAction({ mode: "profile", userId: "guest" }, [MAX, GUEST], false),
    ).toEqual({ kind: "ask" });
  });

  it("opens nothing unasked from a kids profile", () => {
    const kidsCurrent = [profile("max"), profile("kids", { current: true })];
    expect(
      startAction({ mode: "profile", userId: "max" }, kidsCurrent, true),
    ).toEqual({ kind: "ask" });
  });

  it("asks when the chosen profile is no longer saved", () => {
    expect(
      startAction({ mode: "profile", userId: "gone" }, [MAX, KIDS], false),
    ).toEqual({ kind: "ask" });
  });
});

describe("start profile choice", () => {
  it("is the picker until one is made", () => {
    expect(getStartProfileChoice("http://new.test")).toEqual({ mode: "ask" });
  });

  it("is kept per server", () => {
    setStartProfileChoice("http://a.test", { mode: "last" });
    setStartProfileChoice("http://b.test", { mode: "profile", userId: "x" });

    expect(getStartProfileChoice("http://a.test")).toEqual({ mode: "last" });
    expect(getStartProfileChoice("http://b.test")).toEqual({
      mode: "profile",
      userId: "x",
    });
  });
});
