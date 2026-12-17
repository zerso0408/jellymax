import type { Ionicons } from "@expo/vector-icons";

/**
 * A settings screen as the settings list and its search know it: where it opens, its title,
 * its icon tile, and the titles of the settings on it, which the search matches against.
 */
/** The headed groups the settings list is split into, as the iPhone's settings are. */
export const SETTINGS_GROUPS = [
  { id: "general", titleKey: "home.settings.groups.general" },
  { id: "playback", titleKey: "home.settings.groups.playback" },
  { id: "media", titleKey: "home.settings.groups.media" },
  { id: "services", titleKey: "home.settings.groups.services" },
  { id: "system", titleKey: "home.settings.groups.system" },
] as const;

export type SettingsGroupId = (typeof SETTINGS_GROUPS)[number]["id"];

export type SettingsCategory = {
  id: string;
  /** The group of the settings list it is shown in. */
  group: SettingsGroupId;
  route: string;
  titleKey: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** The tile behind the icon, as the iPhone's settings colour theirs. */
  color: string;
  settingKeys: readonly string[];
};

/** The categories in the order the settings list shows them, group by group. Spec: constants/SettingsSearch.test.ts. */
export const SETTINGS_CATEGORIES: readonly SettingsCategory[] = [
  {
    id: "home-screen",
    group: "general",
    route: "/settings/home-screen/page",
    titleKey: "home.settings.home_screen.title",
    icon: "home",
    color: "#0A84FF",
    settingKeys: [
      "home.settings.appearance.show_hero_carousel",
      "home.settings.appearance.use_episode_images_next_up",
      "home.settings.appearance.merge_next_up_continue_watching",
      "home.settings.appearance.show_upcoming_on_home",
      "home.settings.home_screen.rows",
      "home.settings.home_screen.events",
      "home.settings.home_screen.reset",
    ],
  },
  {
    id: "appearance",
    group: "general",
    route: "/settings/appearance/page",
    titleKey: "home.settings.appearance.title",
    icon: "color-palette",
    color: "#64D2FF",
    settingKeys: [
      "home.settings.appearance.hide_remote_session_button",
      "home.settings.appearance.download_live_activity",
      "home.settings.other.show_custom_menu_links",
      "home.settings.other.hide_libraries",
    ],
  },
  {
    id: "tab-bar",
    group: "general",
    route: "/settings/tab-bar/page",
    titleKey: "home.settings.tab_bar.title",
    icon: "apps",
    color: "#FF375F",
    settingKeys: ["home.settings.tab_bar.extra_tab"],
  },
  {
    id: "intro",
    group: "general",
    route: "/settings/intro/page",
    titleKey: "home.settings.intro.title",
    icon: "sparkles",
    color: "#FFD60A",
    settingKeys: [],
  },
  {
    id: "playback-controls",
    group: "playback",
    route: "/settings/playback-controls/page",
    titleKey: "home.settings.playback_controls.title",
    icon: "play",
    color: "#FF9F0A",
    settingKeys: [
      "home.settings.gesture_controls.gesture_controls_title",
      "home.settings.gesture_controls.player_gestures",
      "home.settings.gesture_controls.horizontal_swipe_skip",
      "home.settings.gesture_controls.left_side_brightness",
      "home.settings.gesture_controls.right_side_volume",
      "home.settings.gesture_controls.hold_to_speed",
      "home.settings.gesture_controls.pinch_to_zoom",
      "home.settings.gesture_controls.double_tap_to_seek",
      "home.settings.gesture_controls.hide_volume_slider",
      "home.settings.gesture_controls.hide_brightness_slider",
      "home.settings.media_controls.forward_skip_length",
      "home.settings.media_controls.rewind_length",
      "home.settings.buffer.title",
      "home.settings.buffer.buffer_duration",
      "home.settings.buffer.max_cache_size",
      "home.settings.vo_driver.title",
      "home.settings.other.video_orientation",
      "home.settings.other.safe_area_in_controls",
      "home.settings.other.default_playback_speed",
      "home.settings.other.disable_haptic_feedback",
      "home.settings.other.resume_dialog",
      "home.settings.other.auto_play_next_episode",
      "home.settings.other.audio_only_when_screen_off",
      "home.settings.other.still_watching",
      "home.settings.other.segment_skip_settings",
      "home.settings.other.default_quality",
      "home.settings.quality.title",
    ],
  },
  {
    id: "audio-subtitles",
    group: "playback",
    route: "/settings/audio-subtitles/page",
    titleKey: "home.settings.audio_subtitles.title",
    icon: "chatbox-ellipses",
    color: "#5E5CE6",
    settingKeys: [
      "home.settings.audio.audio_language",
      "home.settings.audio.play_default_audio_track",
      "home.settings.audio.set_audio_track",
      "home.settings.audio.transcode_mode.title",
      "home.settings.subtitles.subtitle_language",
      "home.settings.subtitles.subtitle_mode",
      "home.settings.subtitles.set_subtitle_track",
      "home.settings.subtitles.subtitles_on_mute",
      "home.settings.subtitles.subtitle_appearance_title",
      "home.settings.subtitles.subtitle_font",
      "home.settings.subtitles.subtitle_color",
      "home.settings.subtitles.subtitle_size",
    ],
  },
  {
    id: "downloads",
    group: "media",
    route: "/settings/downloads/page",
    titleKey: "home.settings.downloads.title",
    icon: "arrow-down-circle",
    color: "#30D158",
    settingKeys: [
      "home.settings.downloads.next_episodes_title",
      "home.settings.downloads.default_count",
      "home.settings.downloads.network",
      "home.settings.downloads.delete_any_download",
    ],
  },
  {
    id: "music",
    group: "media",
    route: "/settings/music/page",
    titleKey: "home.settings.music.title",
    icon: "musical-notes",
    color: "#FF375F",
    settingKeys: [
      "home.settings.music.prefer_downloaded",
      "home.settings.music.normalization",
      "home.settings.music.lookahead_enabled",
      "home.settings.music.lookahead_count",
      "home.settings.storage.clear_music_cache",
      "home.settings.storage.delete_all_downloaded_songs",
    ],
  },
  {
    id: "audiobooks",
    group: "media",
    route: "/settings/audiobooks/page",
    titleKey: "audiobooks.title",
    icon: "book",
    color: "#FF9F0A",
    settingKeys: [
      "audiobooks.settings.skip_back",
      "audiobooks.settings.skip_forward",
      "audiobooks.settings.auto_rewind",
      "audiobooks.settings.cache_next_part",
      "audiobooks.settings.delete_downloads",
    ],
  },
  {
    id: "books",
    group: "media",
    route: "/settings/books/page",
    titleKey: "books.title",
    icon: "library",
    color: "#30D158",
    settingKeys: [
      "books.settings.kindle_address",
      "books.reader.direction",
      "books.reader.theme",
      "books.reader.text_size",
      "books.settings.delete_downloads",
    ],
  },
  {
    id: "plugins",
    group: "services",
    route: "/settings/plugins/page",
    titleKey: "home.settings.plugins.plugins_title",
    icon: "extension-puzzle",
    color: "#BF5AF2",
    settingKeys: [
      "home.settings.plugins.wikidata_awards",
      "home.settings.plugins.opensubtitles_enabled",
      "home.settings.plugins.crash_reports",
    ],
  },
  {
    id: "notifications",
    group: "services",
    route: "/settings/notifications/page",
    titleKey: "home.settings.notifications.title",
    icon: "notifications",
    color: "#FF453A",
    settingKeys: [
      "home.settings.notifications.groups.new",
      "home.settings.notifications.groups.follow",
      "home.settings.notifications.groups.push_alerts",
      "home.settings.notifications.push_alerts.episodes",
      "home.settings.notifications.push_alerts.requests",
    ],
  },
  {
    id: "network",
    group: "services",
    route: "/settings/network/page",
    titleKey: "home.settings.network.title",
    icon: "wifi",
    color: "#0A84FF",
    settingKeys: [
      "home.settings.network.local_network",
      "home.settings.network.local_url",
      "home.settings.network.remote_url",
      "home.settings.network.auto_switch_enabled",
      "home.settings.network.home_wifi_networks",
      "custom_headers.title",
    ],
  },
  {
    id: "logs",
    group: "system",
    route: "/settings/logs/page",
    titleKey: "home.settings.logs.logs_title",
    icon: "document-text",
    color: "#8E8E93",
    settingKeys: [],
  },
];

/** How many matches the settings search lists. */
export const SETTINGS_SEARCH_LIMIT = 20;
