import { shownPhoneTab, showsPhoneTab } from "./phoneTabs";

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

describe("shownPhoneTab", () => {
  it("is none by default", () => {
    expect(shownPhoneTab({ phoneTabs: [] })).toBeNull();
  });

  // Two extras made five tabs with search, and iOS folded More into its own
  // overflow tab.
  it("shows one tab even when the setting holds two", () => {
    expect(
      shownPhoneTab({ ...SEERR, phoneTabs: ["favorites", "watchlists"] }),
    ).toBe("favorites");
  });

  it("falls back to a tab it can show", () => {
    expect(shownPhoneTab({ phoneTabs: ["watchlists", "favorites"] })).toBe(
      "favorites",
    );
    expect(shownPhoneTab({ phoneTabs: ["watchlists"] })).toBeNull();
  });
});
