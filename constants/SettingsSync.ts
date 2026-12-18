import type { Settings } from "@/utils/atoms/settings";

/**
 * Settings that belong to the user and follow the account to every device:
 * skipping, playback, the home screen and the libraries, how subtitles look,
 * music and audiobooks, and the addresses of the services the app talks to.
 */
export const SYNCED_SETTING_KEYS = [
  "preferedLanguage",
  "subtitleSize",
  "subtitleBackground",
  "subtitleBackgroundOpacity",
  "subtitleBackgroundPadding",
  "subtitleFont",
  "subtitleColor",
  "subtitleMarginY",
  "subtitleAlignX",
  "subtitleAlignY",
  "subtitlesOnMute",
  "subtitlesOnMuteAllowRestart",
  "skipIntro",
  "skipOutro",
  "skipRecap",
  "skipCommercial",
  "skipPreview",
  "forwardSkipTime",
  "rewindSkipTime",
  "autoPlayNextEpisode",
  "stillWatchingPreset",
  "showResumeDialog",
  "confirmBeforeStoppingPlayback",
  "defaultPlaybackSpeed",
  "playbackSpeedPerMedia",
  "playbackSpeedPerShow",
  "syncPlayIgnoreWait",
  "hiddenLibraries",
  "libraryOptions",
  "savedFilters",
  "mergeNextUpAndContinueWatching",
  "showUpcomingOnHome",
  "hiddenHomeHeroSections",
  "hiddenHomeHeroMediaTypes",
  "useEpisodeImagesForNextUp",
  "showHomeTitles",
  "showHomeBackdrop",
  "showHeroCarousel",
  "showSeriesPosterOnEpisode",
  "hideWatchlistsTab",
  "hideRemoteSessionButton",
  "showCustomMenuLinks",
  "musicNormalizationMode",
  "preferLocalAudio",
  "audiobookSkipBackSeconds",
  "audiobookSkipForwardSeconds",
  "audiobookPlaybackRate",
  "audiobookAutoRewind",
  "kindleEmail",
  "comicReadingDirection",
  "readerTheme",
  "readerFontScale",
  "searchEngine",
  "streamyStatsServerUrl",
  "streamyStatsMovieRecommendations",
  "streamyStatsSeriesRecommendations",
  "streamyStatsPromotedWatchlists",
  "seerrServerUrl",
  "autoLoginSeerr",
  "usePopularPlugin",
  "wikidataAwardsEnabled",
  "openSubtitlesEnabled",
] as const satisfies ReadonlyArray<keyof Settings>;

export type SyncedSettingKey = (typeof SYNCED_SETTING_KEYS)[number];

/**
 * Settings that belong to the device: the player and its buffers, quality and
 * network, the TV's display, the phone's gestures, device services.
 */
export const DEVICE_SETTING_KEYS = [
  "videoPlayer",
  "nativeVideoPlayerTV",
  "nativeVideoPlayerAndroidTV",
  "appleVideoEngine",
  "mpvVoDriver",
  "defaultBitrate",
  "autoBitrateRatio",
  "autoBitrateTtlMinutes",
  "autoBitrateInNetworkMin",
  "autoBitrateAdapt",
  "downloadQuality",
  "nextEpisodesDownloadCount",
  "nextEpisodesNetwork",
  "nextEpisodesDeleteAnyDownload",
  "remotePlaybackQuality",
  "deviceProfile",
  "audioTranscodeMode",
  "bufferMinutes",
  "mpvCacheEnabled",
  "mpvCacheSeconds",
  "mpvDemuxerMaxBytes",
  "mpvDemuxerMaxBackBytes",
  "audioLookaheadEnabled",
  "audioLookaheadCount",
  "audioMaxCacheSizeMB",
  "audiobookCacheNextPart",
  "matchRefreshRate",
  "tvTypographyScale",
  "tvThemeMusicEnabled",
  "enableHorizontalSwipeSkip",
  "enableLeftSideBrightnessSwipe",
  "enableRightSideVolumeSwipe",
  "enableHoldToSpeed",
  "holdToSpeedRate",
  "enablePinchToZoom",
  "enableDoubleTapToSeek",
  "hideVolumeSlider",
  "hideBrightnessSlider",
  "disableHapticFeedback",
  "defaultVideoOrientation",
  "enablePlayerGestures",
  "audioOnlyWhenScreenOff",
  "safeAreaInControlsEnabled",
  "showDownloadLiveActivity",
  "inactivityTimeout",
  "sentryEnabled",
  // The bar fits the device: an iPad's has room a phone's has not.
  "phoneTabs",
] as const satisfies ReadonlyArray<keyof Settings>;

/**
 * Never sent: DisplayPreferences are readable by any client of the account
 * and are no store for a secret.
 */
export const SECRET_SETTING_KEYS = [
  "seerrApiKey",
  "openSubtitlesApiKey",
] as const satisfies ReadonlyArray<keyof Settings>;

/**
 * Already kept elsewhere, and not sent twice: the languages and track choices
 * go to the Jellyfin user profile (`useMediaPreferences`), the home sections
 * and the collection ids come from the plugin and Home Screen Sections.
 */
export const ELSEWHERE_SETTING_KEYS = [
  "subtitleMode",
  "playDefaultAudioTrack",
  "rememberAudioSelections",
  "rememberSubtitleSelections",
  "defaultAudioLanguage",
  "defaultSubtitleLanguage",
  "home",
  "mediaListCollectionIds",
] as const satisfies ReadonlyArray<keyof Settings>;

/** Where on the server the synced settings live: Jellyfin's DisplayPreferences. */
export const SETTINGS_SYNC_PREFERENCES_ID = "settings";
export const SETTINGS_SYNC_CLIENT = "streamyfin";
/** The CustomPrefs entry that holds them, versioned for a later change of shape. */
export const SETTINGS_SYNC_PREF_KEY = "settings.v1";

/**
 * How long after the last change the settings are sent, so a slider dragged
 * or several switches flipped in a row go out as one request.
 */
export const SETTINGS_SYNC_DEBOUNCE_MS = 2_000;

/** Storage key prefix, per user id, of what this device last agreed with the server. */
export const SETTINGS_SYNC_STATE_KEY_PREFIX = "settingsSync.";
