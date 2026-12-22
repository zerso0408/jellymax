import { desktopShortcut, takeSearchFocusRequest } from "./useDesktopShortcuts";

const key = (overrides: Partial<Parameters<typeof desktopShortcut>[0]>) =>
  desktopShortcut({
    key: "Escape",
    inTextField: false,
    overlayOpen: false,
    ...overrides,
  });

describe("desktopShortcut", () => {
  it("goes back on Esc and searches on /", () => {
    expect(key({ key: "Escape" })).toBe("back");
    expect(key({ key: "/" })).toBe("search");
    expect(key({ key: "a" })).toBeNull();
  });

  // Esc in the search field clears or leaves it, and a typed / is a /.
  it("leaves the keys of a text field to it", () => {
    expect(key({ key: "Escape", inTextField: true })).toBeNull();
    expect(key({ key: "/", inTextField: true })).toBeNull();
  });

  // The open menu or dialog closes on Esc: going back as well left the page.
  it("leaves Esc to an open menu or dialog", () => {
    expect(key({ key: "Escape", overlayOpen: true })).toBeNull();
  });

  // Ctrl+F stays the browser's find, and a modified key is someone else's.
  it("ignores keys held with a modifier", () => {
    expect(key({ key: "/", ctrlKey: true })).toBeNull();
    expect(key({ key: "Escape", metaKey: true })).toBeNull();
    expect(key({ key: "/", altKey: true })).toBeNull();
  });
});

describe("takeSearchFocusRequest", () => {
  it("answers no when nothing asked", () => {
    expect(takeSearchFocusRequest()).toBe(false);
  });
});
