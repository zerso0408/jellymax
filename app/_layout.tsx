// Must stay above every other import: it runs the storage migrations.
import "@/utils/bootstrap";
import "@/augmentations";
import { ActionSheetProvider } from "@expo/react-native-action-sheet";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import NetInfo from "@react-native-community/netinfo";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import {
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import * as BackgroundTask from "expo-background-task";
import { Image } from "expo-image";
import { Platform } from "react-native";
import { CurrentTabNote } from "@/components/CurrentTabNote";
import { AppToaster } from "@/components/common/AppToaster";
import { GlobalModal } from "@/components/GlobalModal";
import { AppBadge } from "@/components/notifications/AppBadge";
import { OfflineProgressSync } from "@/components/OfflineProgressSync";
import { PendingAccountSaveModal } from "@/components/PendingAccountSaveModal";
import { SettingsSync } from "@/components/SettingsSync";
import { SeerrAutoLogin } from "@/components/seerr/SeerrAutoLogin";
import { SyncPlayPlaybackBridge } from "@/components/syncplay/SyncPlayPlaybackBridge";
import { TV_LAUNCH_BACKGROUND_COLOR } from "@/constants/TVLaunch";
import { ActionSheetInsets } from "@/hooks/useActionSheet";
import { enableTVMenuKeyInterception } from "@/hooks/useTVBackHandler";
import i18n from "@/i18n";
import { AudiobookPlayerProvider } from "@/providers/AudiobookPlayerProvider";
import { DownloadProvider } from "@/providers/DownloadProvider";
import { GlobalModalProvider } from "@/providers/GlobalModalProvider";
import { InactivityProvider } from "@/providers/InactivityProvider";
import { IntroSheetProvider } from "@/providers/IntroSheetProvider";
import { JellyfinProvider } from "@/providers/JellyfinProvider";
import { MusicPlayerProvider } from "@/providers/MusicPlayerProvider";
import { NativePlayerProvider } from "@/providers/NativePlayerProvider";
import { NetworkStatusProvider } from "@/providers/NetworkStatusProvider";
import { PlaySettingsProvider } from "@/providers/PlaySettingsProvider";
import { ServerUrlProvider } from "@/providers/ServerUrlProvider";
import { SyncPlayProvider } from "@/providers/SyncPlayProvider";
import { WebSocketProvider } from "@/providers/WebSocketProvider";
import { WifiSsidProvider } from "@/providers/WifiSsidProvider";
import {
  BACKGROUND_FETCH_TASK,
  BACKGROUND_FETCH_TASK_SESSIONS,
} from "@/utils/background-tasks";
import { deviceAppLanguage } from "@/utils/deviceLanguage";
import { playerRouteOptions } from "@/utils/directPlayer/playerRouteOptions";
import { LogProvider } from "@/utils/log";
import { storage } from "@/utils/mmkv";
import { responseRoute } from "@/utils/notificationRoute";
import {
  queryDehydrateOptions,
  withoutPersistedMutations,
  withoutRedundantSaves,
} from "@/utils/queryPersistence";
import { shouldRetryQuery } from "@/utils/queryRetry";
import { reportDataError } from "@/utils/reportDataError";
import { markStartup } from "@/utils/startupMarks";

// Every import above has been evaluated: the first stage of a launch.
markStartup("rootLayoutLoaded");

const Notifications = !Platform.isTV ? require("expo-notifications") : null;
const JellyfinCastStopReporter = Platform.isTV
  ? null
  : require("@/components/JellyfinCastStopReporter").JellyfinCastStopReporter;
const JellyfinCastSwitchCarry = Platform.isTV
  ? null
  : require("@/components/JellyfinCastSwitchCarry").JellyfinCastSwitchCarry;
const RemoteTargetMemory = Platform.isTV
  ? null
  : require("@/components/cast/RemoteTargetMemory").RemoteTargetMemory;
const RemotePlayerController = Platform.isTV
  ? null
  : require("@/components/cast/RemotePlayerController").RemotePlayerController;
const OutputPickerActions = Platform.isTV
  ? null
  : require("@/components/cast/OutputPickerActions").OutputPickerActions;
const CastFailureNotice = Platform.isTV
  ? null
  : require("@/components/cast/CastFailureNotice").CastFailureNotice;
const isAndroidTV = Platform.isTV && Platform.OS === "android";
const TVLaunchCover = isAndroidTV
  ? require("@/components/tv/TVLaunchCover").TVLaunchCover
  : null;

import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as TaskManager from "expo-task-manager";
import { atom, Provider as JotaiProvider, useAtomValue } from "jotai";
import { selectAtom } from "jotai/utils";
import { useEffect } from "react";
import { I18nextProvider } from "react-i18next";
import { Appearance, LogBox } from "react-native";
import { SystemBars } from "react-native-edge-to-edge";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Suppress harmless tvOS warning from react-native-gesture-handler
if (Platform.isTV) {
  LogBox.ignoreLogs(["HoverGestureHandler is not supported on tvOS"]);
}

import { useAppLanguage } from "@/hooks/useAppLanguage";
import useRouter from "@/hooks/useAppRouter";
import { useNativePlayerLogBridge } from "@/hooks/useNativePlayerLogBridge";
import { useNotificationActions } from "@/hooks/useNotificationActions";
import { useNotificationRegistration } from "@/hooks/useNotificationRegistration";
import { useNotificationSettingsLink } from "@/hooks/useNotificationSettingsLink";
import { usePushRegistration } from "@/hooks/usePushRegistration";
import { effectiveSettingsAtom, settingsAtom } from "@/utils/atoms/settings";
import {
  applySentryConsent,
  initializeSentryIfConsented,
  wrapRootIfSentryEnabled,
} from "@/utils/sentry";
import { store as jotaiStore } from "@/utils/store";
import "react-native-reanimated";
import {
  configureReanimatedLogger,
  ReanimatedLogLevel,
} from "react-native-reanimated";
import { PopoverMenuHost } from "@/components/common/PopoverMenu";
import { WebAlertHost } from "@/components/common/WebAlert";
import { DesktopIntegration } from "@/components/desktop/DesktopIntegration";
import { isTauri } from "@/utils/desktop/tauri";

// Back from a deep link lands on the tabs. Expo Router 58 dropped the
// navigator's initialRouteName prop in favour of the layout's anchor.
export const unstable_settings = { anchor: "(auth)/(tabs)" };

// Disable strict mode warnings for reading shared values during render
configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
});

// Crash reporting is on by default; this is a no-op if the user opted out
// (or a server admin locked it off). After startup, consent tracks the
// effective settings, so the switch, plugin-pushed defaults, and admin locks
// all take effect immediately.
initializeSentryIfConsented();
jotaiStore.sub(effectiveSettingsAtom, () => {
  // Ignore changes until the persisted settings hydrate; before that the
  // effective value is just defaults and would override a stored opt-out.
  if (jotaiStore.get(settingsAtom) === null) return;
  applySentryConsent(
    jotaiStore.get(effectiveSettingsAtom).sentryEnabled !== false,
  );
});

if (!Platform.isTV) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

// Set the animation options. This is optional.
SplashScreen.setOptions({
  duration: 500,
  fade: true,
});

// Cap expo-image's in-memory cache. Default is unbounded (maxMemoryCost=0),
// which on a 2GB Android TV box leads to ~200MB of decoded backdrops/posters
// pinned in RAM after browsing. Caps are intentionally tighter on TV (which
// has less RAM and runs alongside libmpv/MediaCodec) than on mobile.
// Cost is measured in bytes of decoded bitmap (ARGB8888 = 4 bytes/pixel).
try {
  Image.configureCache({
    maxMemoryCost: Platform.isTV
      ? 8 * 1024 * 1024 // ~8 MB on TV
      : 128 * 1024 * 1024, // ~128 MB on mobile
    maxDiskSize: 200 * 1024 * 1024, // 200 MB disk cache on all platforms
  });
} catch {
  // configureCache is a no-op on some platforms/versions; safe to ignore.
}

/**
 * Opens what a notification is about: one tapped while the app runs, and the one that opened
 * it. A button opens nothing.
 */
function useNotificationObserver() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.isTV) return;

    let isMounted = true;

    // The notification the app was opened by, which is the one case the listener below
    // never sees: it is registered once the app is running, and by then the tap that
    // started it has been and gone. It read only a route sent ready made, which the
    // plugin does not send, so opening a notification from a closed app landed on the
    // home screen.
    Notifications.getLastNotificationResponseAsync().then(
      (response: { notification: any; actionIdentifier: string } | null) => {
        if (!isMounted) return;
        // A button is carried out by useNotificationActions, and opens nothing.
        const route = responseRoute(
          response,
          Notifications.DEFAULT_ACTION_IDENTIFIER,
        );
        if (route) {
          router.push(route as never);
        }
      },
    );

    return () => {
      isMounted = false;
    };
  }, [router]);
}

if (!Platform.isTV) {
  // Earlier builds put the number of sessions playing on the app icon from
  // here. useNotificationRegistration takes the task off; until it has, a run
  // iOS or Android still starts finds the name defined and does nothing.
  TaskManager.defineTask(BACKGROUND_FETCH_TASK_SESSIONS, async () => {
    return BackgroundTask.BackgroundTaskResult.Success;
  });

  TaskManager.defineTask(BACKGROUND_FETCH_TASK, async () => {
    console.log("TaskManager ~ trigger");
    // Background fetch task placeholder - currently unused
    return BackgroundTask.BackgroundTaskResult.Success;
  });
}

function RootLayout() {
  // react-native-web's Appearance has no setter; the web page is dark by its
  // own styles.
  if (Platform.OS !== "web") Appearance.setColorScheme("dark");

  return (
    <GestureHandlerRootView
      style={{
        flex: 1,
        // Keep the root view opaque on Android TV so the native launch logo in
        // DecorView's windowBackground can never peek through after dismissal.
        ...(isAndroidTV && { backgroundColor: TV_LAUNCH_BACKGROUND_COLOR }),
      }}
    >
      <JotaiProvider store={jotaiStore}>
        <ActionSheetProvider>
          <I18nextProvider i18n={i18n}>
            {/* Here and not beside it: ActionSheetProvider takes one child. */}
            <ActionSheetInsets />
            <Layout />
          </I18nextProvider>
        </ActionSheetProvider>
        {TVLaunchCover && <TVLaunchCover />}
        {/* Menus at the pointer: the browser and the desktop app. */}
        {Platform.OS === "web" && <PopoverMenuHost />}
        {Platform.OS === "web" && <WebAlertHost />}
        {isTauri() && <DesktopIntegration />}
      </JotaiProvider>
    </GestureHandlerRootView>
  );
}

// The profiler only mounts where a Sentry client can exist — an ordinary dev
// build never initializes one, and wrap would only warn about it there.
export default wrapRootIfSentryEnabled(RootLayout);

// Render-phase crashes anywhere in the tree get a retry screen instead of a
// blank app, and the error reaches Sentry with its component stack.
export { RouteErrorBoundary as ErrorBoundary } from "@/components/RouteErrorBoundary";

// Set up online manager for network-aware query behavior
onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected);
  });
});

// Every React Query failure funnels through reportDataError instead of
// needing per-call handlers; what it skips and why is in
// utils/reportDataError.ts.
const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => reportDataError("query", query.queryKey, error),
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) =>
      reportDataError("mutation", mutation.options.mutationKey, error),
  }),
  defaultOptions: {
    queries: {
      staleTime: 0, // Always stale - triggers background refetch on mount
      gcTime: 1000 * 60 * 60 * 24, // 24 hours - keep in cache for offline
      networkMode: "offlineFirst", // Return cache first, refetch if online
      refetchOnMount: true, // Refetch when component mounts
      refetchOnReconnect: true, // Refetch when network reconnects
      refetchOnWindowFocus: false, // Not needed for mobile
      retry: shouldRetryQuery, // Never offline, nor for a stale id
    },
    mutations: {
      networkMode: "online", // Only run mutations when online
    },
  },
});

// Create MMKV-based persister for offline support. What it writes and what it
// restores is in utils/queryPersistence.ts.
const mmkvPersister = withoutPersistedMutations(
  withoutRedundantSaves(
    createSyncStoragePersister({
      storage: {
        getItem: (key) => storage.getString(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => storage.remove(key),
      },
    }),
  ),
);

// The layout holds every provider, so it follows only what it uses: following
// all of the settings drew the whole app again for each one changed.
const preferredLanguageAtom = selectAtom(
  effectiveSettingsAtom,
  (settings) => settings.preferedLanguage,
);
const settingsLoadedAtom = atom((get) => get(settingsAtom) !== null);

function Layout() {
  const preferredLanguage = useAtomValue(preferredLanguageAtom);
  const settingsLoaded = useAtomValue(settingsLoadedAtom);

  // Enable TV menu key interception so React Native handles it instead of tvOS
  useEffect(() => {
    enableTVMenuKeyInterception();
  }, []);

  // What the app is shown in, and what the plugin writes this device's
  // notifications in.
  const language = preferredLanguage ?? deviceAppLanguage();

  useAppLanguage(language, settingsLoaded, queryClient, Notifications);

  useNotificationObserver();
  useNotificationActions(queryClient);
  useNotificationSettingsLink();
  useNativePlayerLogBridge();

  const expoPushToken = useNotificationRegistration();

  usePushRegistration(expoPushToken?.data, language);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: mmkvPersister,
        maxAge: 1000 * 60 * 60 * 24, // 24 hours max cache age
        dehydrateOptions: queryDehydrateOptions,
      }}
      onSuccess={() => markStartup("cacheRestored")}
    >
      <SettingsSync />
      <JellyfinProvider>
        <InactivityProvider>
          <WifiSsidProvider>
            <ServerUrlProvider>
              <NetworkStatusProvider>
                <PlaySettingsProvider>
                  <LogProvider>
                    <WebSocketProvider>
                      <SyncPlayProvider>
                        <DownloadProvider>
                          <NativePlayerProvider>
                            <SyncPlayPlaybackBridge />
                            {!Platform.isTV && <AppBadge />}
                            <MusicPlayerProvider>
                              <AudiobookPlayerProvider>
                                <GlobalModalProvider>
                                  <BottomSheetModalProvider>
                                    <IntroSheetProvider>
                                      <ThemeProvider value={DarkTheme}>
                                        <SystemBars
                                          style='light'
                                          hidden={false}
                                        />
                                        <CurrentTabNote />
                                        {JellyfinCastStopReporter && (
                                          <JellyfinCastStopReporter />
                                        )}
                                        {JellyfinCastSwitchCarry && (
                                          <JellyfinCastSwitchCarry />
                                        )}
                                        {RemoteTargetMemory && (
                                          <RemoteTargetMemory />
                                        )}
                                        {RemotePlayerController && (
                                          <RemotePlayerController />
                                        )}
                                        {OutputPickerActions && (
                                          <OutputPickerActions />
                                        )}
                                        {CastFailureNotice && (
                                          <CastFailureNotice />
                                        )}
                                        <Stack>
                                          <Stack.Screen
                                            name='(auth)/(tabs)'
                                            options={{
                                              headerShown: false,
                                              title: "",
                                              header: () => null,
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/player'
                                            options={playerRouteOptions()}
                                          />
                                          <Stack.Screen
                                            name='(auth)/now-playing'
                                            options={{
                                              headerShown: false,
                                              // The iPad's player is the
                                              // wide one and fills the screen
                                              // (useWideAudioPlayer): a sheet
                                              // left the sides empty.
                                              presentation:
                                                Platform.OS === "ios" &&
                                                Platform.isPad
                                                  ? "fullScreenModal"
                                                  : "modal",
                                              gestureEnabled: true,
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/profile-select'
                                            options={{
                                              headerShown: false,
                                              // A page of its own on TV,
                                              // which the back button closes.
                                              presentation: Platform.isTV
                                                ? undefined
                                                : "fullScreenModal",
                                              // Picked, not swiped away: the
                                              // home under it belongs to the
                                              // profile used last.
                                              gestureEnabled: false,
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/profile-add'
                                            options={{
                                              // A sheet over the picker, which
                                              // fills the screen; on the iPad a
                                              // window in the middle, as the
                                              // desktop app's dialog.
                                              presentation:
                                                Platform.OS === "ios" &&
                                                Platform.isPad
                                                  ? "formSheet"
                                                  : "modal",
                                              headerShown: true,
                                              headerStyle: {
                                                backgroundColor: "#171717",
                                              },
                                              contentStyle: {
                                                backgroundColor: "#171717",
                                              },
                                              headerTintColor: "white",
                                              headerShadowVisible: false,
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/audiobook-player'
                                            options={{
                                              headerShown: false,
                                              // The iPad's player is the
                                              // wide one and fills the screen
                                              // (useWideAudioPlayer): a sheet
                                              // left the sides empty.
                                              presentation:
                                                Platform.OS === "ios" &&
                                                Platform.isPad
                                                  ? "fullScreenModal"
                                                  : "modal",
                                              gestureEnabled: true,
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/reader'
                                            options={{
                                              headerShown: false,
                                              // Whole screen: a swipe down
                                              // must not close the book.
                                              presentation: "fullScreenModal",
                                              gestureEnabled: false,
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='login'
                                            options={{
                                              headerShown: true,
                                              title: "",
                                              headerTransparent:
                                                Platform.OS === "ios",
                                            }}
                                          />
                                          <Stack.Screen name='+not-found' />
                                          <Stack.Screen
                                            name='(auth)/tv-syncplay-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-option-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-library-sheet-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-suggestion-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-subtitle-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-request-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-season-select-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='(auth)/tv-issue-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='tv-account-action-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                          <Stack.Screen
                                            name='tv-account-select-modal'
                                            options={{
                                              headerShown: false,
                                              presentation: "transparentModal",
                                              animation: "fade",
                                            }}
                                          />
                                        </Stack>
                                        <AppToaster />
                                        {!Platform.isTV && <GlobalModal />}
                                        {!Platform.isTV && (
                                          <PendingAccountSaveModal />
                                        )}
                                        <SeerrAutoLogin />
                                        <OfflineProgressSync />
                                      </ThemeProvider>
                                    </IntroSheetProvider>
                                  </BottomSheetModalProvider>
                                </GlobalModalProvider>
                              </AudiobookPlayerProvider>
                            </MusicPlayerProvider>
                          </NativePlayerProvider>
                        </DownloadProvider>
                      </SyncPlayProvider>
                    </WebSocketProvider>
                  </LogProvider>
                </PlaySettingsProvider>
              </NetworkStatusProvider>
            </ServerUrlProvider>
          </WifiSsidProvider>
        </InactivityProvider>
      </JellyfinProvider>
    </PersistQueryClientProvider>
  );
}
