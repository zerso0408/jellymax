import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
import { SESSIONS_TASK_INTERVAL_KEY } from "@/constants/Notifications";
import { writeErrorLog } from "@/utils/log";
import { storage } from "@/utils/mmkv";

const BackgroundTaskModule = !Platform.isTV ? BackgroundTask : null;

export const BACKGROUND_FETCH_TASK = "background-fetch";
export const BACKGROUND_FETCH_TASK_SESSIONS = "background-fetch-sessions";

export async function registerBackgroundFetchAsync(): Promise<boolean> {
  if (!BackgroundTaskModule) {
    console.log(
      "BackgroundTask module not available (TV platform or not supported)",
    );
    return false;
  }

  try {
    // Check if task is already registered
    const isRegistered = await TaskManager.isTaskRegisteredAsync(
      BACKGROUND_FETCH_TASK,
    );
    if (isRegistered) {
      console.log("Background fetch task already registered");
      return true;
    }

    await BackgroundTaskModule!.unregisterTaskAsync(BACKGROUND_FETCH_TASK);
    const minimumInterval = Platform.OS === "android" ? 600 : 900;
    await BackgroundTaskModule!.registerTaskAsync(BACKGROUND_FETCH_TASK, {
      minimumInterval,
    });
    console.log("Successfully registered background fetch task");
    return true;
  } catch (error) {
    // Log error but don't throw - background fetch is not critical
    console.warn("Failed to register background fetch task:", error);
    writeErrorLog("Error registering background fetch task", error);
    return false;
  }
}

export async function unregisterBackgroundFetchAsync(): Promise<boolean> {
  if (!BackgroundTaskModule) return false;
  try {
    await BackgroundTaskModule!.unregisterTaskAsync(BACKGROUND_FETCH_TASK);
    console.log("Successfully unregistered background fetch task");
    return true;
  } catch (error) {
    // Log error but don't throw - unregistering is not critical
    console.warn("Failed to unregister background fetch task:", error);
    writeErrorLog("Error unregistering background fetch task", error);
    return false;
  }
}

// Earlier builds registered this task for administrators. It put the number of
// sessions playing on the server on the app icon, which read as unread
// notifications and stayed there; the icon now counts the notification center's
// unread entries (hooks/useAppBadge.ts). The task is only taken off again.
// Unregistering one that is not registered throws, so it is looked up first.
let sessionsTaskChain: Promise<unknown> = Promise.resolve();

async function unregisterBackgroundFetchAsyncSessionsNow(): Promise<boolean> {
  if (!BackgroundTaskModule) return false;
  try {
    if (
      await TaskManager.isTaskRegisteredAsync(BACKGROUND_FETCH_TASK_SESSIONS)
    ) {
      await BackgroundTaskModule!.unregisterTaskAsync(
        BACKGROUND_FETCH_TASK_SESSIONS,
      );
      console.log("Unregistered the background sessions task");
    }
    storage.remove(SESSIONS_TASK_INTERVAL_KEY);
    return true;
  } catch (error) {
    // Log error but don't throw - unregistering is not critical
    console.warn("Failed to unregister background fetch sessions task:", error);
    writeErrorLog("Error unregistering background fetch sessions task", error);
    return false;
  }
}

/** Takes the sessions task of an earlier build off, one call at a time. */
export const unregisterBackgroundFetchAsyncSessions = (): Promise<boolean> => {
  const next = sessionsTaskChain.then(
    unregisterBackgroundFetchAsyncSessionsNow,
  );
  sessionsTaskChain = next.catch(() => {});
  return next;
};
