import { Platform } from "react-native";
import { shownPhoneTabs, showsPhoneTab } from "./phoneTabs";

const SEERR = { seerrServerUrl: "https://seerr.example" };

describe("showsPhoneTab", () => {
  it("shows nothing the user did not put in the bar", () => {
    expect(showsPhoneTab("favorites", { phoneTabs: [] })).toBe(false);
    expect(showsPhoneTab("favorites", undefined)).toBe(false);
  });

  it("shows the favorites once chosen", () => {
    expect(showsPhoneTab("favorites", { phoneTabs: ["favorites"] })).toBe(true);
  });

  it("shows the watchlists only with a Seerr server and the tab not hidden", () => {
    expect(showsPhoneTab("watchlists", { phoneTabs: ["watchlists"] })).toBe(
      false,
    );
    expect(
      showsPhoneTab("watchlists", { ...SEERR, phoneTabs: ["watchlists"] }),
    ).toBe(true);
    expect(
      showsPhoneTab("watchlists", {
        ...SEERR,
        phoneTabs: ["watchlists"],
        hideWatchlistsTab: true,
      }),
    ).toBe(false);
  });
});

describe("shownPhoneTabs", () => {
  it("is none by default", () => {
    expect(shownPhoneTabs({ phoneTabs: [] })).toEqual([]);
  });

  // Two extras made five tabs with search, and iOS folded More into its own
  // overflow tab.
  it("shows one tab even when the setting holds two", () => {
    expect(
      shownPhoneTabs({ ...SEERR, phoneTabs: ["favorites", "watchlists"] }),
    ).toEqual(["favorites"]);
  });

  it("falls back to a tab it can show", () => {
    expect(shownPhoneTabs({ phoneTabs: ["watchlists", "favorites"] })).toEqual([
      "favorites",
    ]);
    expect(shownPhoneTabs({ phoneTabs: ["watchlists"] })).toEqual([]);
  });

  it("shows all of them in the web header, less what it cannot", () => {
    const os = Platform.OS;
    Platform.OS = "web";
    const phoneTabs = ["favorites", "watchlists"] as const;
    expect(shownPhoneTabs({ ...SEERR, phoneTabs: [...phoneTabs] })).toEqual(
      phoneTabs,
    );
    expect(shownPhoneTabs({ phoneTabs: [...phoneTabs] })).toEqual([
      "favorites",
    ]);
    Platform.OS = os;
  });
});
