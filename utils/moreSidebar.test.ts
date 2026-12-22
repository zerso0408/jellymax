import { moreSidebarPlace } from "./moreSidebar";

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
