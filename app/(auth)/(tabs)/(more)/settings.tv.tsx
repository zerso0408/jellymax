import {
  type CultureDto,
  SubtitlePlaybackMode,
} from "@jellyfin/sdk/lib/generated-client";
import { useQueryClient } from "@tanstack/react-query";
import { Directory, Paths } from "expo-file-system";
import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { useAtom } from "jotai";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Animated,
  Platform,
  ScrollView,
  TVFocusGuideView,
  View,
  type ViewInstance,
} from "react-native";
import { bitrateOptions } from "@/components/BitrateSelector";
import { Text } from "@/components/common/Text";
import { TVSaveAccountModal } from "@/components/login/TVSaveAccountModal";
import { TVKidsModeLocked } from "@/components/profiles/TVKidsModeLocked";
import { TVProfileCard } from "@/components/profiles/TVProfileCard";
import { stillWatchingPresetLabel } from "@/components/settings/stillWatchingPresetLabel";
import { TVAutoQualitySettings } from "@/components/settings/TVAutoQualitySettings";
import { TVSubtitlePreview } from "@/components/settings/TVSubtitlePreview";
import type { TVOptionItem } from "@/components/tv";
import {
  TVBelowTabBar,
  TVCustomHeadersSection,
  TVLogoutButton,
  TVSectionHeader,
  TVSettingsOptionButton,
  TVSettingsStepper,
  TVSettingsTextInput,
  TVSettingsToggle,
  useTVBelowTabBarContentTop,
} from "@/components/tv";
import {
  TV_SIDEBAR_LEFT_PADDING,
  TV_SIDEBAR_RIGHT_PADDING,
  type TVSidebarIcon,
  TVSidebarItem,
  useTVFoldingSidebar,
} from "@/components/tv/TVSidebar";
import { PERMISSION_ASKED_KEY } from "@/constants/Notifications";
import {
  APPLE_BUFFER_MINUTES,
  SAVED_SUBTITLES_CACHE_DIR,
  SUBTITLE_PREFETCH_CACHE_DIR,
} from "@/constants/Playback";
import { PROFILE_SELECT_ROUTE } from "@/constants/Profiles";
import {
  STILL_WATCHING_PRESET_ORDER,
  type StillWatchingPreset,
} from "@/constants/StillWatching";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useMediaPreferences } from "@/hooks/useMediaPreferences";
import { useProfileSwitcher } from "@/hooks/useProfileSwitcher";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useTVOptionModal } from "@/hooks/useTVOptionModal";
import { APP_LANGUAGES } from "@/i18n";
import { clearCache as clearAudioCache } from "@/providers/AudioStorage";
import {
  apiAtom,
  cacheVersionAtom,
  useJellyfin,
  userAtom,
} from "@/providers/JellyfinProvider";
import { useSyncPlay } from "@/providers/SyncPlayProvider";
import {
  AudioTranscodeMode,
  defaultValues,
  getActiveVideoPlayerEngine,
  InactivityTimeout,
  isAetherEngineSupported,
  isNativeChromeActive,
  isNativePlayerSupportedTV,
  type MpvCacheMode,
  type MpvVoDriver,
  type SegmentSkipMode,
  TVTypographyScale,
  useSettings,
  VideoPlayer,
} from "@/utils/atoms/settings";
import { bitrateLabel } from "@/utils/bitrate";
import { INTEGRATION_CONFIG_KEY_PREFIX } from "@/utils/customHeaders";
import { ORIGINAL_LANGUAGE } from "@/utils/jellyfin/serverVersion";
import { storage } from "@/utils/mmkv";
import { findSavedServer, toProfiles } from "@/utils/profiles";
import { requestTVFocus } from "@/utils/requestTVFocus";
import { scaleSize } from "@/utils/scaleSize";
import {
  type AccountSecurityType,
  getPreviousServers,
} from "@/utils/secureCredentials";
import {
  getStartProfileChoice,
  type StartProfileChoice,
  setStartProfileChoice,
} from "@/utils/startProfile";
import { coerceStillWatchingPreset } from "@/utils/stillWatching";
import { clearTopShelfCacheSafely } from "@/utils/topshelf/cache";
import { shouldShowMpvVoDriverSetting } from "@/utils/tv/settingsVisibility";

type SettingsSection =
  | "profile"
  | "playback"
  | "audio"
  | "subtitles"
  | "appearance"
  | "plugins"
  | "info";

const SEGMENT_SKIP_ROWS: {
  key:
    | "skipIntro"
    | "skipOutro"
    | "skipRecap"
    | "skipCommercial"
    | "skipPreview";
  labelKey: string;
}[] = [
  { key: "skipIntro", labelKey: "skip_intro" },
  { key: "skipOutro", labelKey: "skip_outro" },
  { key: "skipRecap", labelKey: "skip_recap" },
  { key: "skipCommercial", labelKey: "skip_commercial" },
  { key: "skipPreview", labelKey: "skip_preview" },
];

// Covered by components/tv/settings/settingsTabRoot.test.tsx: a spec under app/
// would become a route.
export default function SettingsTV() {
  // Kids mode keeps the settings closed, sign out among them; the tab stays
  // for its way to the profiles.
  const kidsMode = useKidsMode();
  if (kidsMode) return <TVKidsModeLocked />;
  return <SettingsTVContent />;
}

function SettingsTVContent() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // The title rests where it did, whether or not the area starts below a tab bar.
  const contentTop = useTVBelowTabBarContentTop(120);

  // The settings as a sidebar of sections, as the library has its libraries:
  // the pane beside it shows the one the focus rests on.
  const sections = useMemo(
    (): { key: SettingsSection; label: string; icon: TVSidebarIcon }[] => [
      {
        key: "profile",
        label: t("home.settings.switch_user.account"),
        icon: "person-circle-outline",
      },
      {
        key: "playback",
        label: t("home.settings.video_player.title"),
        icon: "play-circle-outline",
      },
      {
        key: "audio",
        label: t("home.settings.audio.audio_title"),
        icon: "volume-high-outline",
      },
      {
        key: "subtitles",
        label: t("home.settings.subtitles.subtitle_title"),
        icon: "chatbox-ellipses-outline",
      },
      {
        key: "appearance",
        label: t("home.settings.appearance.title"),
        icon: "color-palette-outline",
      },
      {
        key: "plugins",
        label: t("home.settings.plugins.plugins_title"),
        icon: "extension-puzzle-outline",
      },
      {
        key: "info",
        label: t("home.settings.storage.storage_title"),
        icon: "server-outline",
      },
    ],
    [t],
  );
  const [section, setSection] = useState<SettingsSection>("profile");

  // The profile signed in now, its protection set here as on the phone's
  // profiles page. Nothing is picked from the settings, so nothing to close.
  const {
    serverUrl: profileServerUrl,
    server: profileServer,
    current: currentProfile,
    protectCurrent,
  } = useProfileSwitcher({ onDone: () => {} });
  const [protecting, setProtecting] = useState(false);
  const securityLabel = (security: AccountSecurityType) =>
    security === "pin"
      ? t("save_account.pin_code")
      : security === "password"
        ? t("login.password_placeholder")
        : t("save_account.no_protection");
  const sidebar = useTVFoldingSidebar();
  // Select on a section moves the focus into its pane, whose guide hands it
  // to the first row.
  const paneRef = useRef<ViewInstance | null>(null);
  const { settings, updateSettings, pluginSettings } = useSettings();
  const { available: syncPlayAvailable } = useSyncPlay();
  const { logout } = useJellyfin();
  const router = useRouter();
  const [user] = useAtom(userAtom);
  const [api] = useAtom(apiAtom);
  const [, setCacheVersion] = useAtom(cacheVersionAtom);
  const { showOptions } = useTVOptionModal();
  const {
    updateMediaSettings,
    cultures,
    supportsOriginalAudioLanguage,
    isReady,
  } = useMediaPreferences();
  const typography = useScaledTVTypography();
  const queryClient = useQueryClient();

  // Local state for OpenSubtitles API key (only commit on blur)
  const [openSubtitlesApiKey, setOpenSubtitlesApiKey] = useState(
    settings.openSubtitlesApiKey || "",
  );

  // The profile picker is a page of its own: back from it, Android TV leaves
  // the focus nowhere, so it goes back to the row that opened it. The row
  // must not use hasTVPreferredFocus for this, which a tab root must not set.
  const switchUserRowRef = useRef<ViewInstance>(null);
  const pickerOpened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!pickerOpened.current) return;
      pickerOpened.current = false;
      requestTVFocus(switchUserRowRef.current);
    }, []),
  );
  const handleSwitchUser = () => {
    pickerOpened.current = true;
    router.push(PROFILE_SELECT_ROUTE);
  };

  // What the app starts with on this server, as on the phone's profiles page.
  const serverUrl = api?.basePath ?? "";
  const [startChoice, setStartChoice] = useState(() =>
    getStartProfileChoice(serverUrl),
  );
  const savedProfiles = useMemo(
    () =>
      toProfiles(
        findSavedServer(getPreviousServers(), serverUrl)?.accounts ?? [],
        user,
      ).filter((profile) => profile.saved),
    [serverUrl, user],
  );
  const startChoiceKey = (choice: StartProfileChoice) =>
    choice.mode === "profile" ? `profile:${choice.userId}` : choice.mode;
  const startOptions: TVOptionItem<StartProfileChoice>[] = [
    { mode: "ask" } as const,
    { mode: "last" } as const,
    ...savedProfiles.map(
      (profile) => ({ mode: "profile", userId: profile.userId }) as const,
    ),
  ].map((choice) => ({
    value: choice,
    selected: startChoiceKey(choice) === startChoiceKey(startChoice),
    label:
      choice.mode === "ask"
        ? t("profiles.start_ask")
        : choice.mode === "last"
          ? t("profiles.start_last")
          : t("profiles.start_always", {
              name:
                savedProfiles.find((p) => p.userId === choice.userId)?.name ??
                "",
            }),
  }));
  const startChoiceLabel =
    startOptions.find((option) => option.selected)?.label ?? "";

  // Handle clearing all cache in the entire app
  const handleClearCache = async () => {
    Alert.alert(
      t("home.settings.storage.clear_all_cache_confirm"),
      t("home.settings.storage.clear_all_cache_confirm_desc"),
      [
        {
          text: t("common.cancel"),
          style: "cancel",
        },
        {
          text: t("common.ok"),
          onPress: async () => {
            try {
              // 1. Clear React Query Cache (memory & MMKV)
              storage.remove("REACT_QUERY_OFFLINE_CACHE");
              await queryClient.resetQueries();

              // 2. Clear expo-image cache (memory & disk)
              await Image.clearDiskCache();
              Image.clearMemoryCache();

              // 3. Clear AudioStorage (music) cache
              await clearAudioCache();

              // 4. Clear TopShelf cache
              clearTopShelfCacheSafely();

              // 5. Clear Subtitle Cache
              storage.remove("downloadedSubtitles.json");
              // The downloaded remote subtitles, and the sidecars the player
              // prefetches before an ExoPlayer session.
              for (const name of [
                SAVED_SUBTITLES_CACHE_DIR,
                SUBTITLE_PREFETCH_CACHE_DIR,
              ]) {
                const subtitlesDir = new Directory(Paths.cache, name);
                if (subtitlesDir.exists) {
                  await subtitlesDir.delete();
                }
              }

              // 6. Clear MMKV caches like extracted image colors and other non-essential storage keys
              const keysToKeep = [
                "settings",
                "serverUrl",
                "token",
                "user",
                "deviceId",
                "previousServers",
                PERMISSION_ASKED_KEY,
                "hasShownIntro",
                "multiAccountMigrated",
                "selectedTVServer",
                "downloads.v2.json",
              ];
              const allKeys = storage.getAllKeys();
              for (const key of allKeys) {
                // The per-integration header configs are settings, not cache —
                // clearing them would silently drop the user's proxy auth.
                if (
                  !keysToKeep.includes(key) &&
                  !key.startsWith(INTEGRATION_CONFIG_KEY_PREFIX)
                ) {
                  storage.remove(key);
                }
              }

              // 7. Increment cache version to force remount of components
              setCacheVersion((v) => v + 1);
            } catch (error) {
              console.error("Failed to clear cache:", error);
              Alert.alert(
                t("home.settings.toasts.error_deleting_files"),
                t("home.settings.storage.clear_all_cache_error_desc"),
              );
            }
          },
        },
      ],
    );
  };

  const currentAudioTranscode =
    settings.audioTranscodeMode || AudioTranscodeMode.Auto;
  const currentSubtitleMode =
    settings.subtitleMode || SubtitlePlaybackMode.Default;
  const currentAlignX = settings.subtitleAlignX ?? "center";
  const currentAlignY = settings.subtitleAlignY ?? "bottom";
  const currentTypographyScale =
    settings.tvTypographyScale || TVTypographyScale.Default;
  const currentCacheMode = settings.mpvCacheEnabled ?? "auto";
  const currentVoDriver = settings.mpvVoDriver ?? "gpu-next";
  const currentLanguage = settings.preferedLanguage;

  // Video player selection. MPV is the default; ExoPlayer is only offered
  // as an opt-in alternative on Android TV. The selector is hidden on
  // other platforms. Apple TV instead gets an opt-in toggle for the
  // experimental fully-native tvOS player (default off).
  //
  // Both read the ENGINE (getActiveVideoPlayerEngine), not the effective
  // renderer: the native toggle picks the controls layer only, and the
  // chrome decodes with the selected engine — so with the toggle on, the
  // ExoPlayer row and the engine-specific sections below must still
  // reflect the ExoPlayer pick.
  const isAndroidTv = Platform.OS === "android" && Platform.isTV;
  const currentVideoPlayer = getActiveVideoPlayerEngine(settings);
  const isMpv = currentVideoPlayer !== VideoPlayer.ExoPlayer;
  // One buffer length for both of its engines; mpv has its own elsewhere.
  const isAppleTV = Platform.OS === "ios";
  const bufferMinutes = settings.bufferMinutes ?? APPLE_BUFFER_MINUTES.default;

  // Shared style for the ExoPlayer / MPV limitation notes shown under the
  // selector when the respective player is active. All pixel values scaled
  // so the layout holds on 4K TVs (see utils/scaleSize.ts).
  const playerNoteStyle = {
    color: "#9CA3AF",
    fontSize: typography.callout - 2,
    marginTop: scaleSize(4),
    marginBottom: scaleSize(12),
    marginLeft: scaleSize(8),
    marginRight: scaleSize(8),
  } as const;

  // Audio transcoding options
  const audioTranscodeModeOptions: TVOptionItem<AudioTranscodeMode>[] = useMemo(
    () => [
      {
        label: t("home.settings.audio.transcode_mode.auto"),
        value: AudioTranscodeMode.Auto,
        selected: currentAudioTranscode === AudioTranscodeMode.Auto,
      },
      {
        label: t("home.settings.audio.transcode_mode.stereo"),
        value: AudioTranscodeMode.ForceStereo,
        selected: currentAudioTranscode === AudioTranscodeMode.ForceStereo,
      },
      {
        label: t("home.settings.audio.transcode_mode.5_1"),
        value: AudioTranscodeMode.Allow51,
        selected: currentAudioTranscode === AudioTranscodeMode.Allow51,
      },
      {
        label: t("home.settings.audio.transcode_mode.passthrough"),
        value: AudioTranscodeMode.AllowAll,
        selected: currentAudioTranscode === AudioTranscodeMode.AllowAll,
      },
    ],
    [t, currentAudioTranscode],
  );

  const languageName = (culture: CultureDto | null | undefined) =>
    culture?.DisplayName ||
    culture?.ThreeLetterISOLanguageName ||
    t("home.settings.subtitles.unknown_language");

  const audioLanguageOptions: TVOptionItem<CultureDto | null>[] =
    useMemo(() => {
      const selectedLanguage =
        settings.defaultAudioLanguage?.ThreeLetterISOLanguageName;
      return [
        {
          label: t("home.settings.audio.none"),
          value: null,
          selected: !settings.defaultAudioLanguage,
        },
        ...(supportsOriginalAudioLanguage
          ? [
              {
                label: t("home.settings.audio.original_language"),
                value: {
                  ThreeLetterISOLanguageName: ORIGINAL_LANGUAGE,
                } as CultureDto,
                selected: selectedLanguage === ORIGINAL_LANGUAGE,
              },
            ]
          : []),
        ...cultures.map((culture) => ({
          label: languageName(culture),
          value: culture,
          selected:
            selectedLanguage !== undefined &&
            culture.ThreeLetterISOLanguageName === selectedLanguage,
        })),
      ];
    }, [
      cultures,
      settings.defaultAudioLanguage,
      supportsOriginalAudioLanguage,
      t,
    ]);

  const subtitleLanguageOptions: TVOptionItem<CultureDto | null>[] =
    useMemo(() => {
      const selectedLanguage =
        settings.defaultSubtitleLanguage?.ThreeLetterISOLanguageName;
      return [
        {
          label: t("home.settings.subtitles.none"),
          value: null,
          selected: !settings.defaultSubtitleLanguage,
        },
        ...cultures.map((culture) => ({
          label: languageName(culture),
          value: culture,
          selected:
            selectedLanguage !== undefined &&
            culture.ThreeLetterISOLanguageName === selectedLanguage,
        })),
      ];
    }, [cultures, settings.defaultSubtitleLanguage, t]);

  // Subtitle mode options
  const subtitleModeOptions: TVOptionItem<SubtitlePlaybackMode>[] = useMemo(
    () => [
      {
        label: t("home.settings.subtitles.modes.Default"),
        value: SubtitlePlaybackMode.Default,
        selected: currentSubtitleMode === SubtitlePlaybackMode.Default,
      },
      {
        label: t("home.settings.subtitles.modes.Smart"),
        value: SubtitlePlaybackMode.Smart,
        selected: currentSubtitleMode === SubtitlePlaybackMode.Smart,
      },
      {
        label: t("home.settings.subtitles.modes.OnlyForced"),
        value: SubtitlePlaybackMode.OnlyForced,
        selected: currentSubtitleMode === SubtitlePlaybackMode.OnlyForced,
      },
      {
        label: t("home.settings.subtitles.modes.Always"),
        value: SubtitlePlaybackMode.Always,
        selected: currentSubtitleMode === SubtitlePlaybackMode.Always,
      },
      {
        label: t("home.settings.subtitles.modes.None"),
        value: SubtitlePlaybackMode.None,
        selected: currentSubtitleMode === SubtitlePlaybackMode.None,
      },
    ],
    [t, currentSubtitleMode],
  );

  const fontOptions: TVOptionItem<string>[] = useMemo(
    () =>
      [
        {
          label: t("home.settings.subtitles.fonts.system"),
          value: "System",
        },
        {
          label: t("home.settings.subtitles.fonts.sans_serif"),
          value: "sans-serif",
        },
        { label: t("home.settings.subtitles.fonts.serif"), value: "serif" },
        {
          label: t("home.settings.subtitles.fonts.monospace"),
          value: "monospace",
        },
        {
          label: t("home.settings.subtitles.fonts.dyslexic"),
          value: "opendyslexic",
        },
      ].map((font) => ({
        ...font,
        selected: font.value === settings.subtitleFont,
      })),
    [settings.subtitleFont, t],
  );

  const subtitleColorOptions: TVOptionItem<string>[] = useMemo(
    () =>
      [
        { label: t("home.settings.subtitles.colors.white"), value: "#FFFFFF" },
        { label: t("home.settings.subtitles.colors.yellow"), value: "#FFFF00" },
        { label: t("home.settings.subtitles.colors.cyan"), value: "#00FFFF" },
        { label: t("home.settings.subtitles.colors.green"), value: "#00FF00" },
        {
          label: t("home.settings.subtitles.colors.magenta"),
          value: "#FF00FF",
        },
        { label: t("home.settings.subtitles.colors.red"), value: "#FF0000" },
      ].map((color) => ({
        ...color,
        selected: color.value === settings.subtitleColor,
      })),
    [settings.subtitleColor, t],
  );

  // MPV alignment options
  const alignXOptions: TVOptionItem<string>[] = useMemo(
    () => [
      {
        label: t("home.settings.subtitles.align.left"),
        value: "left",
        selected: currentAlignX === "left",
      },
      {
        label: t("home.settings.subtitles.align.center"),
        value: "center",
        selected: currentAlignX === "center",
      },
      {
        label: t("home.settings.subtitles.align.right"),
        value: "right",
        selected: currentAlignX === "right",
      },
    ],
    [currentAlignX, t],
  );

  const alignYOptions: TVOptionItem<string>[] = useMemo(
    () => [
      {
        label: t("home.settings.subtitles.align.top"),
        value: "top",
        selected: currentAlignY === "top",
      },
      {
        label: t("home.settings.subtitles.align.center"),
        value: "center",
        selected: currentAlignY === "center",
      },
      {
        label: t("home.settings.subtitles.align.bottom"),
        value: "bottom",
        selected: currentAlignY === "bottom",
      },
    ],
    [currentAlignY, t],
  );

  // Cache mode options
  const cacheModeOptions: TVOptionItem<MpvCacheMode>[] = useMemo(
    () => [
      {
        label: t("home.settings.buffer.cache_auto"),
        value: "auto",
        selected: currentCacheMode === "auto",
      },
      {
        label: t("home.settings.buffer.cache_yes"),
        value: "yes",
        selected: currentCacheMode === "yes",
      },
      {
        label: t("home.settings.buffer.cache_no"),
        value: "no",
        selected: currentCacheMode === "no",
      },
    ],
    [t, currentCacheMode],
  );

  // VO driver options
  const voDriverOptions: TVOptionItem<MpvVoDriver>[] = useMemo(
    () => [
      {
        label: t("home.settings.vo_driver.gpu_next"),
        value: "gpu-next",
        selected: currentVoDriver === "gpu-next",
      },
      {
        label: t("home.settings.vo_driver.gpu"),
        value: "gpu",
        selected: currentVoDriver === "gpu",
      },
    ],
    [t, currentVoDriver],
  );

  // Video player backend options (Android TV only)
  const videoPlayerOptions: TVOptionItem<VideoPlayer>[] = useMemo(
    () => [
      {
        label: t("home.settings.video_player.exoplayer"),
        value: VideoPlayer.ExoPlayer,
        selected: currentVideoPlayer === VideoPlayer.ExoPlayer,
      },
      {
        label: t("home.settings.video_player.mpv"),
        value: VideoPlayer.MPV,
        selected: currentVideoPlayer === VideoPlayer.MPV,
      },
    ],
    [t, currentVideoPlayer],
  );

  // Typography scale options
  const typographyScaleOptions: TVOptionItem<TVTypographyScale>[] = useMemo(
    () => [
      {
        label: t("home.settings.appearance.display_size_small"),
        value: TVTypographyScale.Small,
        selected: currentTypographyScale === TVTypographyScale.Small,
      },
      {
        label: t("home.settings.appearance.display_size_default"),
        value: TVTypographyScale.Default,
        selected: currentTypographyScale === TVTypographyScale.Default,
      },
      {
        label: t("home.settings.appearance.display_size_large"),
        value: TVTypographyScale.Large,
        selected: currentTypographyScale === TVTypographyScale.Large,
      },
      {
        label: t("home.settings.appearance.display_size_extra_large"),
        value: TVTypographyScale.ExtraLarge,
        selected: currentTypographyScale === TVTypographyScale.ExtraLarge,
      },
    ],
    [t, currentTypographyScale],
  );

  // Language options
  const languageOptions: TVOptionItem<string | undefined>[] = useMemo(
    () => [
      {
        label: t("home.settings.languages.system"),
        value: undefined,
        selected: !currentLanguage,
      },
      ...APP_LANGUAGES.map((lang) => ({
        label: lang.label,
        value: lang.value,
        selected: currentLanguage === lang.value,
      })),
    ],
    [t, currentLanguage],
  );

  // Inactivity timeout options (TV security feature)
  const currentInactivityTimeout =
    settings.inactivityTimeout ?? InactivityTimeout.Disabled;

  const inactivityTimeoutOptions: TVOptionItem<InactivityTimeout>[] = useMemo(
    () => [
      {
        label: t("home.settings.security.inactivity_timeout.disabled"),
        value: InactivityTimeout.Disabled,
        selected: currentInactivityTimeout === InactivityTimeout.Disabled,
      },
      {
        label: t("home.settings.security.inactivity_timeout.1_minute"),
        value: InactivityTimeout.OneMinute,
        selected: currentInactivityTimeout === InactivityTimeout.OneMinute,
      },
      {
        label: t("home.settings.security.inactivity_timeout.5_minutes"),
        value: InactivityTimeout.FiveMinutes,
        selected: currentInactivityTimeout === InactivityTimeout.FiveMinutes,
      },
      {
        label: t("home.settings.security.inactivity_timeout.15_minutes"),
        value: InactivityTimeout.FifteenMinutes,
        selected: currentInactivityTimeout === InactivityTimeout.FifteenMinutes,
      },
      {
        label: t("home.settings.security.inactivity_timeout.30_minutes"),
        value: InactivityTimeout.ThirtyMinutes,
        selected: currentInactivityTimeout === InactivityTimeout.ThirtyMinutes,
      },
      {
        label: t("home.settings.security.inactivity_timeout.1_hour"),
        value: InactivityTimeout.OneHour,
        selected: currentInactivityTimeout === InactivityTimeout.OneHour,
      },
      {
        label: t("home.settings.security.inactivity_timeout.4_hours"),
        value: InactivityTimeout.FourHours,
        selected: currentInactivityTimeout === InactivityTimeout.FourHours,
      },
      {
        label: t("home.settings.security.inactivity_timeout.24_hours"),
        value: InactivityTimeout.TwentyFourHours,
        selected:
          currentInactivityTimeout === InactivityTimeout.TwentyFourHours,
      },
    ],
    [t, currentInactivityTimeout],
  );

  const stillWatchingOptions: TVOptionItem<StillWatchingPreset>[] = useMemo(
    () =>
      STILL_WATCHING_PRESET_ORDER.map((preset) => ({
        label: stillWatchingPresetLabel(t, preset),
        value: preset,
        selected:
          preset === coerceStillWatchingPreset(settings.stillWatchingPreset),
      })),
    [t, settings.stillWatchingPreset],
  );

  // Get display labels for option buttons
  const audioTranscodeLabel = useMemo(() => {
    const option = audioTranscodeModeOptions.find((o) => o.selected);
    return option?.label || t("home.settings.audio.transcode_mode.auto");
  }, [audioTranscodeModeOptions, t]);

  const audioLanguageLabel = useMemo(() => {
    const option = audioLanguageOptions.find((o) => o.selected);
    return option?.label || t("home.settings.audio.none");
  }, [audioLanguageOptions, t]);

  const subtitleLanguageLabel = useMemo(() => {
    const option = subtitleLanguageOptions.find((o) => o.selected);
    return option?.label || t("home.settings.subtitles.none");
  }, [subtitleLanguageOptions, t]);

  const subtitleModeLabel = useMemo(() => {
    const option = subtitleModeOptions.find((o) => o.selected);
    return option?.label || t("home.settings.subtitles.modes.Default");
  }, [subtitleModeOptions, t]);

  const subtitleFontLabel = useMemo(() => {
    const option = fontOptions.find((o) => o.selected);
    return option?.label || t("home.settings.subtitles.fonts.system");
  }, [fontOptions, t]);

  const subtitleColorLabel = useMemo(() => {
    const option = subtitleColorOptions.find((o) => o.selected);
    return option?.label || t("home.settings.subtitles.colors.white");
  }, [subtitleColorOptions, t]);

  const alignXLabel = useMemo(() => {
    const option = alignXOptions.find((o) => o.selected);
    return option?.label || t("home.settings.subtitles.align.center");
  }, [alignXOptions, t]);

  const alignYLabel = useMemo(() => {
    const option = alignYOptions.find((o) => o.selected);
    return option?.label || t("home.settings.subtitles.align.bottom");
  }, [alignYOptions, t]);

  const typographyScaleLabel = useMemo(() => {
    const option = typographyScaleOptions.find((o) => o.selected);
    return option?.label || t("home.settings.appearance.display_size_default");
  }, [typographyScaleOptions, t]);

  const cacheModeLabel = useMemo(() => {
    const option = cacheModeOptions.find((o) => o.selected);
    return option?.label || t("home.settings.buffer.cache_auto");
  }, [cacheModeOptions, t]);

  const voDriverLabel = useMemo(() => {
    const option = voDriverOptions.find((o) => o.selected);
    return option?.label || t("home.settings.vo_driver.gpu_next");
  }, [voDriverOptions, t]);

  const videoPlayerLabel = useMemo(() => {
    const option = videoPlayerOptions.find((o) => o.selected);
    return option?.label || "MPV";
  }, [videoPlayerOptions]);

  const languageLabel = useMemo(() => {
    if (!currentLanguage) return t("home.settings.languages.system");
    const option = APP_LANGUAGES.find((l) => l.value === currentLanguage);
    return option?.label || t("home.settings.languages.system");
  }, [currentLanguage, t]);

  const inactivityTimeoutLabel = useMemo(() => {
    const option = inactivityTimeoutOptions.find((o) => o.selected);
    return (
      option?.label || t("home.settings.security.inactivity_timeout.disabled")
    );
  }, [inactivityTimeoutOptions, t]);

  // Segment skip: same auto/ask/none choice for every segment type.
  const segmentSkipModeLabel = (mode: SegmentSkipMode) =>
    t(`home.settings.other.segment_skip_${mode}`);

  const buildSegmentSkipOptions = (
    current: SegmentSkipMode,
  ): TVOptionItem<SegmentSkipMode>[] => [
    {
      label: t("home.settings.other.segment_skip_auto"),
      value: "auto",
      selected: current === "auto",
    },
    {
      label: t("home.settings.other.segment_skip_ask"),
      value: "ask",
      selected: current === "ask",
    },
    {
      label: t("home.settings.other.segment_skip_none"),
      value: "none",
      selected: current === "none",
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <TVBelowTabBar>
        <View style={{ flex: 1, flexDirection: "row" }}>
          <Animated.View
            style={{
              width: sidebar.width,
              overflow: "hidden",
              paddingTop: contentTop,
            }}
          >
            {/* autoFocus: back from the pane lands on the section it shows. */}
            <TVFocusGuideView autoFocus style={{ flex: 1 }}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                style={{ overflow: "visible" }}
                contentContainerStyle={{
                  paddingLeft: TV_SIDEBAR_LEFT_PADDING,
                  paddingRight: TV_SIDEBAR_RIGHT_PADDING,
                  // Room for the focused item's scale inside the clipped column.
                  paddingTop: scaleSize(8),
                  paddingBottom: insets.bottom + 60,
                  gap: scaleSize(6),
                }}
              >
                {sections.map((entry) => (
                  <TVSidebarItem
                    key={entry.key}
                    label={entry.label}
                    icon={entry.icon}
                    selected={entry.key === section}
                    folded={sidebar.folded}
                    onFocus={() => {
                      sidebar.open();
                      setSection(entry.key);
                    }}
                    onBlur={sidebar.foldSoon}
                    onPress={() => requestTVFocus(paneRef.current)}
                  />
                ))}
              </ScrollView>
            </TVFocusGuideView>
          </Animated.View>

          {/* The focus comes into the pane on its first row. */}
          <TVFocusGuideView
            {...({ ref: paneRef } as object)}
            autoFocus
            style={{ flex: 1 }}
            onFocusEnter={sidebar.fold}
          >
            <ScrollView
              key={section}
              style={{ flex: 1 }}
              contentContainerStyle={{
                paddingTop: contentTop,
                paddingBottom: insets.bottom + 60,
                paddingLeft: scaleSize(40),
                paddingRight: insets.right + 80,
              }}
              showsVerticalScrollIndicator={false}
            >
              {/* Header */}
              <Text
                style={{
                  fontSize: typography.title,
                  fontWeight: "bold",
                  color: "#FFFFFF",
                  marginBottom: 8,
                }}
              >
                {sections.find((entry) => entry.key === section)?.label}
              </Text>
              {section === "profile" && (
                <Text
                  style={{
                    fontSize: typography.callout,
                    color: "#A3A3A3",
                    marginBottom: 8,
                  }}
                >
                  {t("home.settings.categories.synced_hint")}
                </Text>
              )}

              {section === "profile" && (
                <>
                  {currentProfile && (
                    <TVProfileCard
                      serverUrl={profileServerUrl}
                      serverName={profileServer?.name}
                      profile={currentProfile}
                      securityLabel={`${t("save_account.security_option")}: ${securityLabel(currentProfile.security)}`}
                    />
                  )}
                  {/* Account Section */}
                  <TVSectionHeader
                    title={t("home.settings.switch_user.account")}
                  />
                  <TVSettingsOptionButton
                    ref={switchUserRowRef}
                    label={t("profiles.switch")}
                    value={user?.Name || "-"}
                    onPress={handleSwitchUser}
                  />
                  {currentProfile && (
                    <TVSettingsOptionButton
                      label={
                        currentProfile.security === "none"
                          ? t("profiles.protect", {
                              name: currentProfile.name,
                            })
                          : t("profiles.change_protection", {
                              name: currentProfile.name,
                            })
                      }
                      value={securityLabel(currentProfile.security)}
                      onPress={() => setProtecting(true)}
                    />
                  )}
                  <TVSettingsOptionButton
                    label={t("profiles.start_title")}
                    value={startChoiceLabel}
                    onPress={() =>
                      showOptions({
                        title: t("profiles.start_title"),
                        options: startOptions,
                        onSelect: (choice) => {
                          setStartProfileChoice(serverUrl, choice);
                          setStartChoice(choice);
                        },
                      })
                    }
                  />
                </>
              )}
              {section === "playback" && syncPlayAvailable && (
                <>
                  <TVSectionHeader title={t("syncplay.title")} />
                  <TVSettingsToggle
                    label={t("syncplay.ignore_wait")}
                    value={settings.syncPlayIgnoreWait}
                    onToggle={(value) =>
                      updateSettings({ syncPlayIgnoreWait: value })
                    }
                  />
                </>
              )}
              {section === "profile" && (
                <>
                  {/* Security Section */}
                  <TVSectionHeader title={t("home.settings.security.title")} />
                  <TVSettingsOptionButton
                    label={t("home.settings.security.inactivity_timeout.title")}
                    value={inactivityTimeoutLabel}
                    onPress={() =>
                      showOptions({
                        title: t(
                          "home.settings.security.inactivity_timeout.title",
                        ),
                        options: inactivityTimeoutOptions,
                        onSelect: (value) =>
                          updateSettings({ inactivityTimeout: value }),
                      })
                    }
                  />
                  {/* As on the phone's profiles page: what makes a kids
                      profile, and why the grown-up ones want a PIN. */}
                  <Text
                    style={{
                      fontSize: typography.callout - 4,
                      color: "#737373",
                      marginTop: scaleSize(16),
                      marginLeft: scaleSize(8),
                    }}
                  >
                    {t("profiles.protect_hint")}
                  </Text>

                  {/* Logout Button */}
                  <View style={{ marginTop: 48, alignItems: "center" }}>
                    <TVLogoutButton onPress={logout} />
                  </View>
                </>
              )}
              {section === "playback" && (
                <>
                  {/* Video Player Section */}
                  <TVSectionHeader
                    title={t("home.settings.video_player.title")}
                  />

                  {/* Engine selector — Android TV only */}
                  {isAndroidTv && (
                    <>
                      <TVSettingsOptionButton
                        disabledByAdmin={pluginSettings?.videoPlayer?.locked}
                        label={t("home.settings.video_player.title")}
                        value={videoPlayerLabel}
                        onPress={() =>
                          showOptions({
                            title: t("home.settings.video_player.title"),
                            options: videoPlayerOptions,
                            onSelect: (value) =>
                              updateSettings({ videoPlayer: value }),
                          })
                        }
                      />
                      {!isMpv && (
                        <Text style={playerNoteStyle}>
                          {t("home.settings.video_player.exoplayer_note")}
                        </Text>
                      )}
                      {isMpv && (
                        <Text style={playerNoteStyle}>
                          {t("home.settings.video_player.mpv_note")}
                        </Text>
                      )}
                    </>
                  )}

                  {/* Native tvOS player — Apple TV on tvOS 26+, default on */}
                  {isNativePlayerSupportedTV && (
                    <>
                      <TVSettingsToggle
                        disabledByAdmin={
                          pluginSettings?.nativeVideoPlayerTV?.locked
                        }
                        label={t("home.settings.video_player.native_tv")}
                        value={settings.nativeVideoPlayerTV}
                        onToggle={(value) =>
                          updateSettings({ nativeVideoPlayerTV: value })
                        }
                      />
                      <Text style={playerNoteStyle}>
                        {t("home.settings.video_player.native_tv_note")}
                      </Text>
                      {/* The engine of the native player; the previous player is mpv's. */}
                      {isAetherEngineSupported &&
                        settings.nativeVideoPlayerTV !== false && (
                          <>
                            <TVSettingsToggle
                              disabledByAdmin={
                                pluginSettings?.appleVideoEngine?.locked
                              }
                              label={t("home.settings.video_player.aether_tv")}
                              value={settings.appleVideoEngine !== "mpv"}
                              onToggle={(value) =>
                                updateSettings({
                                  appleVideoEngine: value ? "aether" : "mpv",
                                })
                              }
                            />
                            <Text style={playerNoteStyle}>
                              {t("home.settings.video_player.aether_tv_note")}
                            </Text>
                          </>
                        )}
                    </>
                  )}

                  {/* Native Android TV player opt-in — Android TV, default off */}
                  {isAndroidTv && (
                    <>
                      <TVSettingsToggle
                        disabledByAdmin={
                          pluginSettings?.nativeVideoPlayerAndroidTV?.locked
                        }
                        label={t("home.settings.video_player.native_tv")}
                        value={settings.nativeVideoPlayerAndroidTV === true}
                        onToggle={(value) =>
                          updateSettings({ nativeVideoPlayerAndroidTV: value })
                        }
                      />
                      <Text style={playerNoteStyle}>
                        {t("home.settings.video_player.native_android_tv_note")}
                      </Text>
                    </>
                  )}

                  <TVSettingsOptionButton
                    disabledByAdmin={pluginSettings?.defaultBitrate?.locked}
                    label={t("home.settings.other.default_quality")}
                    value={
                      settings.defaultBitrate
                        ? bitrateLabel(t, settings.defaultBitrate)
                        : ""
                    }
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.other.default_quality"),
                        options: bitrateOptions(t, settings.defaultBitrate),
                        onSelect: (value) =>
                          updateSettings({ defaultBitrate: value }),
                      })
                    }
                  />

                  <TVAutoQualitySettings />

                  {/* Refresh-rate matching — native Android TV player only (the JS
              route reads no contentFrameRate), default off: the display mode
              switch is non-seamless on most panels, a brief black flash on
              frame-rate changes. */}
                  {isAndroidTv && isNativeChromeActive(settings) && (
                    <>
                      <TVSettingsToggle
                        disabledByAdmin={
                          pluginSettings?.matchRefreshRate?.locked
                        }
                        label={t(
                          "home.settings.video_player.match_refresh_rate",
                        )}
                        value={settings.matchRefreshRate === true}
                        onToggle={(value) =>
                          updateSettings({ matchRefreshRate: value })
                        }
                      />
                      <Text style={playerNoteStyle}>
                        {t(
                          "home.settings.video_player.match_refresh_rate_note",
                        )}
                      </Text>
                    </>
                  )}

                  <TVSettingsToggle
                    disabledByAdmin={pluginSettings?.showResumeDialog?.locked}
                    label={t("home.settings.other.resume_dialog")}
                    value={settings.showResumeDialog}
                    onToggle={(value) =>
                      updateSettings({ showResumeDialog: value })
                    }
                  />

                  <TVSettingsToggle
                    disabledByAdmin={
                      pluginSettings?.confirmBeforeStoppingPlayback?.locked
                    }
                    label={t(
                      "home.settings.other.confirm_before_stopping_playback",
                    )}
                    value={settings.confirmBeforeStoppingPlayback}
                    onToggle={(value) =>
                      updateSettings({ confirmBeforeStoppingPlayback: value })
                    }
                  />

                  {/* Only the native TV players ask "Still watching?", and only
              instead of an autoplay */}
                  {isNativeChromeActive(settings) &&
                    settings.autoPlayNextEpisode && (
                      <TVSettingsOptionButton
                        disabledByAdmin={
                          pluginSettings?.stillWatchingPreset?.locked
                        }
                        label={t("home.settings.other.still_watching")}
                        value={stillWatchingPresetLabel(
                          t,
                          settings.stillWatchingPreset,
                        )}
                        onPress={() =>
                          showOptions({
                            title: t("home.settings.other.still_watching"),
                            options: stillWatchingOptions,
                            onSelect: (value) =>
                              updateSettings({ stillWatchingPreset: value }),
                          })
                        }
                      />
                    )}
                </>
              )}
              {section === "audio" && (
                <>
                  {/* Audio Section */}
                  <TVSectionHeader
                    title={t("home.settings.audio.audio_title")}
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.audio.audio_language")}
                    value={audioLanguageLabel}
                    disabledByAdmin={
                      pluginSettings?.defaultAudioLanguage?.locked
                    }
                    disabled={!isReady}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.audio.language"),
                        options: audioLanguageOptions,
                        onSelect: (value) =>
                          updateMediaSettings({ defaultAudioLanguage: value }),
                      })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.audio.play_default_audio_track")}
                    value={settings.playDefaultAudioTrack}
                    disabledByAdmin={
                      pluginSettings?.playDefaultAudioTrack?.locked
                    }
                    onToggle={(value) =>
                      updateMediaSettings({ playDefaultAudioTrack: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.audio.set_audio_track")}
                    value={settings.rememberAudioSelections}
                    disabledByAdmin={
                      pluginSettings?.rememberAudioSelections?.locked
                    }
                    onToggle={(value) =>
                      updateMediaSettings({ rememberAudioSelections: value })
                    }
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.audio.transcode_mode.title")}
                    value={audioTranscodeLabel}
                    disabledByAdmin={pluginSettings?.audioTranscodeMode?.locked}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.audio.transcode_mode.title"),
                        options: audioTranscodeModeOptions,
                        onSelect: (value) =>
                          updateSettings({ audioTranscodeMode: value }),
                      })
                    }
                  />
                </>
              )}
              {section === "subtitles" && (
                <>
                  {/* Subtitles Section */}
                  <TVSectionHeader
                    title={t("home.settings.subtitles.subtitle_title")}
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.subtitles.subtitle_language")}
                    value={subtitleLanguageLabel}
                    disabledByAdmin={
                      pluginSettings?.defaultSubtitleLanguage?.locked
                    }
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.subtitles.language"),
                        options: subtitleLanguageOptions,
                        onSelect: (value) =>
                          updateMediaSettings({
                            defaultSubtitleLanguage: value,
                          }),
                      })
                    }
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.subtitles.subtitle_mode")}
                    value={subtitleModeLabel}
                    disabledByAdmin={pluginSettings?.subtitleMode?.locked}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.subtitles.subtitle_mode"),
                        options: subtitleModeOptions,
                        onSelect: (value) =>
                          updateMediaSettings({ subtitleMode: value }),
                      })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.subtitles.set_subtitle_track")}
                    value={settings.rememberSubtitleSelections}
                    disabledByAdmin={
                      pluginSettings?.rememberSubtitleSelections?.locked
                    }
                    onToggle={(value) =>
                      updateMediaSettings({ rememberSubtitleSelections: value })
                    }
                  />

                  {/* Subtitle Appearance Section */}
                  <TVSectionHeader
                    title={t(
                      "home.settings.subtitles.subtitle_appearance_title",
                    )}
                  />
                  {/* The look set below, on a playing clip as the player
                      draws it, as the phone's settings show it. */}
                  <View
                    style={{
                      marginTop: scaleSize(8),
                      marginBottom: scaleSize(8),
                    }}
                  >
                    <TVSubtitlePreview width={scaleSize(620)} />
                  </View>
                  <TVSettingsOptionButton
                    label={t("home.settings.subtitles.subtitle_font")}
                    value={subtitleFontLabel}
                    disabledByAdmin={pluginSettings?.subtitleFont?.locked}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.subtitles.subtitle_font"),
                        options: fontOptions,
                        onSelect: (value) =>
                          updateSettings({ subtitleFont: value }),
                      })
                    }
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.subtitles.subtitle_color")}
                    value={subtitleColorLabel}
                    disabledByAdmin={pluginSettings?.subtitleColor?.locked}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.subtitles.subtitle_color"),
                        options: subtitleColorOptions,
                        onSelect: (value) =>
                          updateSettings({ subtitleColor: value }),
                      })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.subtitles.subtitles_on_mute")}
                    value={settings.subtitlesOnMute}
                    disabled={pluginSettings?.subtitlesOnMute?.locked}
                    onToggle={(value) =>
                      updateSettings({ subtitlesOnMute: value })
                    }
                  />
                  {settings.subtitlesOnMute && (
                    <TVSettingsToggle
                      label={t(
                        "home.settings.subtitles.subtitles_on_mute_allow_restart",
                      )}
                      value={settings.subtitlesOnMuteAllowRestart}
                      disabled={
                        pluginSettings?.subtitlesOnMuteAllowRestart?.locked
                      }
                      onToggle={(value) =>
                        updateSettings({ subtitlesOnMuteAllowRestart: value })
                      }
                    />
                  )}
                  <TVSettingsStepper
                    label={t("home.settings.subtitles.subtitle_size")}
                    value={settings.subtitleSize}
                    disabledByAdmin={pluginSettings?.subtitleSize?.locked}
                    onDecrease={() => {
                      const newValue = Math.max(
                        0.1,
                        settings.subtitleSize - 0.1,
                      );
                      updateSettings({
                        subtitleSize: Math.round(newValue * 10) / 10,
                      });
                    }}
                    onIncrease={() => {
                      const newValue = Math.min(
                        3.0,
                        settings.subtitleSize + 0.1,
                      );
                      updateSettings({
                        subtitleSize: Math.round(newValue * 10) / 10,
                      });
                    }}
                    formatValue={(v) => `${v.toFixed(1)}x`}
                  />
                  <TVSettingsStepper
                    label={t("home.settings.subtitles.subtitle_margin_y")}
                    value={
                      settings.subtitleMarginY ??
                      defaultValues.subtitleMarginY ??
                      0
                    }
                    disabledByAdmin={pluginSettings?.subtitleMarginY?.locked}
                    onDecrease={() => {
                      const newValue = Math.max(
                        -100,
                        (settings.subtitleMarginY ??
                          defaultValues.subtitleMarginY ??
                          0) - 5,
                      );
                      updateSettings({ subtitleMarginY: newValue });
                    }}
                    onIncrease={() => {
                      const newValue = Math.min(
                        100,
                        (settings.subtitleMarginY ??
                          defaultValues.subtitleMarginY ??
                          0) + 5,
                      );
                      updateSettings({ subtitleMarginY: newValue });
                    }}
                  />
                  {isMpv && (
                    <TVSettingsOptionButton
                      label={t("home.settings.subtitles.subtitle_align_x")}
                      value={alignXLabel}
                      disabledByAdmin={pluginSettings?.subtitleAlignX?.locked}
                      // ExoPlayer follows authored cue alignment; hide on ExoPlayer.
                      onPress={() =>
                        showOptions({
                          title: t("home.settings.subtitles.subtitle_align_x"),
                          options: alignXOptions,
                          onSelect: (value) =>
                            updateSettings({
                              subtitleAlignX: value as
                                | "left"
                                | "center"
                                | "right",
                            }),
                        })
                      }
                    />
                  )}
                  <TVSettingsOptionButton
                    label={t("home.settings.subtitles.subtitle_align_y")}
                    value={alignYLabel}
                    disabledByAdmin={pluginSettings?.subtitleAlignY?.locked}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.subtitles.subtitle_align_y"),
                        options: alignYOptions,
                        onSelect: (value) =>
                          updateSettings({
                            subtitleAlignY: value as
                              | "top"
                              | "center"
                              | "bottom",
                          }),
                      })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.subtitles.subtitle_background")}
                    value={settings.subtitleBackground}
                    disabledByAdmin={pluginSettings?.subtitleBackground?.locked}
                    onToggle={(value) =>
                      updateSettings({ subtitleBackground: value })
                    }
                  />
                  {settings.subtitleBackground && (
                    <TVSettingsStepper
                      label={t(
                        "home.settings.subtitles.subtitle_background_opacity",
                      )}
                      value={settings.subtitleBackgroundOpacity ?? 60}
                      disabledByAdmin={
                        pluginSettings?.subtitleBackgroundOpacity?.locked
                      }
                      onDecrease={() => {
                        const newValue = Math.max(
                          0,
                          (settings.subtitleBackgroundOpacity ?? 60) - 5,
                        );
                        updateSettings({ subtitleBackgroundOpacity: newValue });
                      }}
                      onIncrease={() => {
                        const newValue = Math.min(
                          100,
                          (settings.subtitleBackgroundOpacity ?? 60) + 5,
                        );
                        updateSettings({ subtitleBackgroundOpacity: newValue });
                      }}
                      formatValue={(v) => `${v}%`}
                    />
                  )}
                  {settings.subtitleBackground && isMpv && (
                    <TVSettingsStepper
                      label={t(
                        "home.settings.subtitles.subtitle_background_padding",
                      )}
                      value={settings.subtitleBackgroundPadding ?? 8}
                      disabledByAdmin={
                        pluginSettings?.subtitleBackgroundPadding?.locked
                      }
                      onDecrease={() => {
                        const newValue = Math.max(
                          0,
                          (settings.subtitleBackgroundPadding ?? 8) - 1,
                        );
                        updateSettings({ subtitleBackgroundPadding: newValue });
                      }}
                      onIncrease={() => {
                        const newValue = Math.min(
                          30,
                          (settings.subtitleBackgroundPadding ?? 8) + 1,
                        );
                        updateSettings({ subtitleBackgroundPadding: newValue });
                      }}
                    />
                  )}

                  {/* OpenSubtitles Section */}
                  <TVSectionHeader
                    title={
                      t("home.settings.subtitles.opensubtitles_title") ||
                      "OpenSubtitles"
                    }
                  />
                  <Text
                    style={{
                      color: "#9CA3AF",
                      fontSize: typography.callout - 2,
                      marginBottom: 16,
                      marginLeft: 8,
                    }}
                  >
                    {t("home.settings.subtitles.opensubtitles_hint") ||
                      "Enter your OpenSubtitles API key to enable client-side subtitle search as a fallback when your Jellyfin server doesn't have a subtitle provider configured."}
                  </Text>
                  <TVSettingsTextInput
                    label={
                      t("home.settings.subtitles.opensubtitles_api_key") ||
                      "API Key"
                    }
                    value={openSubtitlesApiKey}
                    placeholder={
                      t(
                        "home.settings.subtitles.opensubtitles_api_key_placeholder",
                      ) || "Enter API key..."
                    }
                    onChangeText={setOpenSubtitlesApiKey}
                    onBlur={() => updateSettings({ openSubtitlesApiKey })}
                    secureTextEntry
                  />
                  <Text
                    style={{
                      color: "#6B7280",
                      fontSize: typography.callout - 4,
                      marginTop: 8,
                      marginLeft: 8,
                    }}
                  >
                    {t("home.settings.subtitles.opensubtitles_get_key") ||
                      "Get your free API key at opensubtitles.com/en/consumers"}
                  </Text>
                </>
              )}
              {section === "playback" && (
                <>
                  {/* Buffer + video output sections — MPV only. The buffer knobs
              steer mpv's demuxer cache and vo gpu-next/gpu is a libmpv
              concept; ExoPlayer derives its LoadControl internally, so with
              it selected these settings would be dead, and a stale value
              could imply it still steers playback. */}
                  {isAppleTV && (
                    <>
                      <TVSectionHeader
                        title={t("home.settings.buffer.title")}
                      />
                      <TVSettingsStepper
                        label={t("home.settings.buffer.buffer_duration")}
                        value={bufferMinutes}
                        disabledByAdmin={pluginSettings?.bufferMinutes?.locked}
                        onDecrease={() =>
                          updateSettings({
                            bufferMinutes: Math.max(
                              APPLE_BUFFER_MINUTES.min,
                              bufferMinutes - 1,
                            ),
                          })
                        }
                        onIncrease={() =>
                          updateSettings({
                            bufferMinutes: Math.min(
                              APPLE_BUFFER_MINUTES.max,
                              bufferMinutes + 1,
                            ),
                          })
                        }
                        formatValue={(v) => `${v} min`}
                      />
                    </>
                  )}
                  {isMpv && !isAppleTV && (
                    <>
                      <TVSectionHeader
                        title={t("home.settings.buffer.title")}
                      />
                      <TVSettingsOptionButton
                        label={t("home.settings.buffer.cache_mode")}
                        value={cacheModeLabel}
                        onPress={() =>
                          showOptions({
                            title: t("home.settings.buffer.cache_mode"),
                            options: cacheModeOptions,
                            onSelect: (value) =>
                              updateSettings({ mpvCacheEnabled: value }),
                          })
                        }
                      />

                      {shouldShowMpvVoDriverSetting(isMpv) && (
                        <>
                          <TVSectionHeader
                            title={t("home.settings.vo_driver.title")}
                          />
                          <TVSettingsOptionButton
                            label={t("home.settings.vo_driver.vo_mode")}
                            value={voDriverLabel}
                            onPress={() =>
                              showOptions({
                                title: t("home.settings.vo_driver.vo_mode"),
                                options: voDriverOptions,
                                onSelect: (value) =>
                                  updateSettings({ mpvVoDriver: value }),
                              })
                            }
                          />
                        </>
                      )}

                      <TVSettingsStepper
                        label={t("home.settings.buffer.buffer_duration")}
                        value={settings.mpvCacheSeconds ?? 10}
                        onDecrease={() => {
                          const newValue = Math.max(
                            5,
                            (settings.mpvCacheSeconds ?? 10) - 5,
                          );
                          updateSettings({ mpvCacheSeconds: newValue });
                        }}
                        onIncrease={() => {
                          const newValue = Math.min(
                            120,
                            (settings.mpvCacheSeconds ?? 10) + 5,
                          );
                          updateSettings({ mpvCacheSeconds: newValue });
                        }}
                        formatValue={(v) => `${v}s`}
                      />
                      <TVSettingsStepper
                        label={t("home.settings.buffer.max_cache_size")}
                        value={settings.mpvDemuxerMaxBytes ?? 150}
                        onDecrease={() => {
                          const newValue = Math.max(
                            50,
                            (settings.mpvDemuxerMaxBytes ?? 150) - 25,
                          );
                          updateSettings({ mpvDemuxerMaxBytes: newValue });
                        }}
                        onIncrease={() => {
                          const newValue = Math.min(
                            500,
                            (settings.mpvDemuxerMaxBytes ?? 150) + 25,
                          );
                          updateSettings({ mpvDemuxerMaxBytes: newValue });
                        }}
                        formatValue={(v) => `${v} MB`}
                      />
                      <TVSettingsStepper
                        label={t("home.settings.buffer.max_backward_cache")}
                        value={settings.mpvDemuxerMaxBackBytes ?? 50}
                        onDecrease={() => {
                          const newValue = Math.max(
                            25,
                            (settings.mpvDemuxerMaxBackBytes ?? 50) - 25,
                          );
                          updateSettings({ mpvDemuxerMaxBackBytes: newValue });
                        }}
                        onIncrease={() => {
                          const newValue = Math.min(
                            200,
                            (settings.mpvDemuxerMaxBackBytes ?? 50) + 25,
                          );
                          updateSettings({ mpvDemuxerMaxBackBytes: newValue });
                        }}
                        formatValue={(v) => `${v} MB`}
                      />
                    </>
                  )}
                </>
              )}
              {section === "playback" && (
                <>
                  {/* Segment Skip Section */}
                  <TVSectionHeader
                    title={t("home.settings.other.segment_skip_settings")}
                  />
                  {SEGMENT_SKIP_ROWS.map((row, _index) => {
                    const current = (settings[row.key] ??
                      "ask") as SegmentSkipMode;
                    const rowLabel = t(`home.settings.other.${row.labelKey}`);
                    const lockedByAdmin =
                      pluginSettings?.[row.key]?.locked ?? false;
                    return (
                      <TVSettingsOptionButton
                        key={row.key}
                        label={rowLabel}
                        value={segmentSkipModeLabel(current)}
                        disabledByAdmin={lockedByAdmin}
                        onPress={() => {
                          if (lockedByAdmin) return;
                          showOptions({
                            title: rowLabel,
                            options: buildSegmentSkipOptions(current),
                            onSelect: (value) =>
                              updateSettings({ [row.key]: value }),
                          });
                        }}
                      />
                    );
                  })}
                </>
              )}
              {section === "appearance" && (
                <>
                  {/* Appearance Section */}
                  <TVSectionHeader
                    title={t("home.settings.appearance.title")}
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.appearance.display_size")}
                    value={typographyScaleLabel}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.appearance.display_size"),
                        options: typographyScaleOptions,
                        onSelect: (value) =>
                          updateSettings({ tvTypographyScale: value }),
                      })
                    }
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.languages.app_language")}
                    value={languageLabel}
                    onPress={() =>
                      showOptions({
                        title: t("home.settings.languages.app_language"),
                        options: languageOptions,
                        onSelect: (value) =>
                          updateSettings({ preferedLanguage: value }),
                      })
                    }
                  />
                  <TVSettingsToggle
                    label={t(
                      "home.settings.appearance.merge_next_up_continue_watching",
                    )}
                    value={settings.mergeNextUpAndContinueWatching}
                    onToggle={(value) =>
                      updateSettings({ mergeNextUpAndContinueWatching: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.appearance.show_upcoming_on_home")}
                    value={settings.showUpcomingOnHome}
                    onToggle={(value) =>
                      updateSettings({ showUpcomingOnHome: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t(
                      "home.settings.appearance.use_episode_images_next_up",
                    )}
                    value={settings.useEpisodeImagesForNextUp}
                    onToggle={(value) =>
                      updateSettings({ useEpisodeImagesForNextUp: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.appearance.show_home_backdrop")}
                    value={settings.showHomeBackdrop}
                    onToggle={(value) =>
                      updateSettings({ showHomeBackdrop: value })
                    }
                  />
                  <TVSettingsToggle
                    disabledByAdmin={pluginSettings?.showHeroCarousel?.locked}
                    label={t("home.settings.appearance.show_hero_carousel")}
                    value={settings.showHeroCarousel}
                    onToggle={(value) =>
                      updateSettings({ showHeroCarousel: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t(
                      "home.settings.appearance.show_series_poster_on_episode",
                    )}
                    value={settings.showSeriesPosterOnEpisode}
                    onToggle={(value) =>
                      updateSettings({ showSeriesPosterOnEpisode: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.appearance.theme_music")}
                    value={settings.tvThemeMusicEnabled}
                    onToggle={(value) =>
                      updateSettings({ tvThemeMusicEnabled: value })
                    }
                  />
                </>
              )}
              {section === "plugins" && (
                <>
                  {/* Plugins Section — lookups the client makes directly, without
              going through Jellyfin. */}
                  <TVSectionHeader
                    title={t("home.settings.plugins.plugins_title")}
                  />
                  <TVSettingsToggle
                    label={t("home.settings.plugins.wikidata_awards")}
                    value={settings.wikidataAwardsEnabled}
                    onToggle={(value) =>
                      updateSettings({ wikidataAwardsEnabled: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.plugins.opensubtitles_enabled")}
                    value={settings.openSubtitlesEnabled}
                    onToggle={(value) =>
                      updateSettings({ openSubtitlesEnabled: value })
                    }
                  />
                  <TVSettingsToggle
                    label={t("home.settings.plugins.crash_reports")}
                    value={settings.sentryEnabled}
                    disabledByAdmin={
                      pluginSettings?.sentryEnabled?.locked === true
                    }
                    onToggle={(value) =>
                      updateSettings({ sentryEnabled: value })
                    }
                  />

                  {/* Custom proxy auth headers for Jellyfin and each integration */}
                  <TVCustomHeadersSection
                    serverUrl={storage.getString("serverUrl")}
                  />
                </>
              )}
              {section === "info" && (
                <>
                  {/* Storage Section */}
                  <TVSectionHeader
                    title={t("home.settings.storage.storage_title")}
                  />
                  <TVSettingsOptionButton
                    label={t("home.settings.storage.clear_all_cache")}
                    value=''
                    onPress={handleClearCache}
                  />
                </>
              )}
            </ScrollView>
          </TVFocusGuideView>
        </View>
      </TVBelowTabBar>
      <TVSaveAccountModal
        visible={protecting}
        onClose={() => setProtecting(false)}
        onSave={(securityType, pinCode) => {
          setProtecting(false);
          void protectCurrent(securityType, pinCode);
        }}
        username={currentProfile?.name ?? ""}
      />
    </View>
  );
}
