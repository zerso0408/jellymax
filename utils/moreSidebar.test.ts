import {
  isMoreSubpage,
  moreSidebarPlace,
  ownsMoreHeaderTitle,
} from "./moreSidebar";

test.each([
  ["index", "favorites"],
  ["favorites/see-all", "favorites"],
  ["watchlists/index", "watchlist"],
  ["add-profile", "profile"],
  ["remote/[sessionId]", "remote"],
  ["server/users/[userId]", "server"],
])("%s stands beside the More sidebar, with %s picked", (route, selected) => {
  expect(moreSidebarPlace(route)).toMatchObject({ sidebar: "more", selected });
});

test.each([
  ["settings", "overview"],
  ["settings/appearance/page", "appearance"],
  ["settings/appearance/hide-libraries/page", "appearance"],
  ["settings/plugins/seerr/page", "plugins"],
  ["settings/segment-skip/page", "playback-controls"],
])("%s stands beside the settings, with %s picked", (route, selected) => {
  expect(moreSidebarPlace(route)).toEqual({ sidebar: "settings", selected });
});

test.each([
  "items/page",
  "series/[id]",
  "watchlists/create",
  "watchlists/[watchlistId]",
])("%s has no sidebar", (route) => {
  expect(moreSidebarPlace(route)).toBeNull();
});

// A page under a section's own one had its back button taken away with the
// section's: "Show all" under Favorites left no way back.
describe("isMoreSubpage", () => {
  test.each([
    ["favorites/see-all", true],
    ["server/users/[userId]", true],
    ["server/logs/[name]", true],
    ["remote/[sessionId]", true],
    ["server/users/new", true],
    ["favorites/index", false],
    ["index", false],
    ["server/users/index", true],
    ["server/devices", true],
    ["server/logs/index", true],
    ["server/index", false],
    ["remote/index", false],
    ["settings/appearance/page", false],
    ["sessions/index", false],
  ])("%s → %s", (route, expected) => {
    expect(isMoreSubpage(route)).toBe(expected);
  });
});

// The sidebar blanked the header's title on its pages, and with it the
// watchlist's switch of kinds that an iPad puts there.
test("only the watchlist keeps its header's middle from the sidebar", () => {
  expect(ownsMoreHeaderTitle("watchlists/index")).toBe(true);
  expect(ownsMoreHeaderTitle("favorites/index")).toBe(false);
  expect(ownsMoreHeaderTitle("index")).toBe(false);
});
