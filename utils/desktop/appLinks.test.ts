import { opensInBrowser, routeOfAppLink } from "./appLinks";

describe("routeOfAppLink", () => {
  it("opens the route a jellymax link names, its query kept", () => {
    expect(routeOfAppLink("jellymax://items/page?id=abc")).toBe(
      "/items/page?id=abc",
    );
  });

  // The same rules as the phones' links (utils/nativeIntent.ts).
  it("sends a TV setup link to the companion login", () => {
    expect(routeOfAppLink("jellymax://tv-setup?code=1")).toBe(
      `/companion-login?setup=${encodeURIComponent("/tv-setup?code=1")}`,
    );
  });

  it("leaves a link of another scheme alone", () => {
    expect(routeOfAppLink("https://example.com/items")).toBeNull();
  });
});

describe("opensInBrowser", () => {
  it("sends web pages and mail to the system", () => {
    expect(opensInBrowser("https://www.youtube.com/watch?v=x")).toBe(true);
    expect(opensInBrowser("mailto:a@b.c")).toBe(true);
  });

  it("keeps the app's own and unparsable links", () => {
    expect(opensInBrowser("jellymax://items/page?id=1")).toBe(false);
    expect(opensInBrowser("/settings")).toBe(false);
    expect(opensInBrowser(undefined)).toBe(false);
  });
});
