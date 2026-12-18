jest.mock("expo-background-task", () => ({
  registerTaskAsync: jest.fn(async () => {}),
  unregisterTaskAsync: jest.fn(async () => {}),
}));
jest.mock("expo-task-manager", () => ({
  isTaskRegisteredAsync: jest.fn(async () => false),
}));

import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { SESSIONS_TASK_INTERVAL_KEY } from "@/constants/Notifications";
import {
  BACKGROUND_FETCH_TASK_SESSIONS,
  unregisterBackgroundFetchAsyncSessions,
} from "@/utils/background-tasks";
import { storage } from "@/utils/mmkv";

const unregister = BackgroundTask.unregisterTaskAsync as jest.Mock;
const isRegistered = TaskManager.isTaskRegisteredAsync as jest.Mock;

beforeEach(() => {
  storage.clearAll();
  unregister.mockClear();
  jest.spyOn(console, "log").mockImplementation(() => {});
  isRegistered.mockResolvedValue(false);
});

describe("the sessions background task of earlier builds", () => {
  test("is unregistered with its interval", async () => {
    isRegistered.mockResolvedValue(true);
    storage.set(SESSIONS_TASK_INTERVAL_KEY, 15);

    await expect(unregisterBackgroundFetchAsyncSessions()).resolves.toBe(true);

    expect(unregister).toHaveBeenCalledWith(BACKGROUND_FETCH_TASK_SESSIONS);
    expect(storage.getNumber(SESSIONS_TASK_INTERVAL_KEY)).toBeUndefined();
  });

  // Unregistering a task that is not there throws, which landed in the error
  // log on every launch.
  test("is not unregistered when it is not there", async () => {
    await expect(unregisterBackgroundFetchAsyncSessions()).resolves.toBe(true);

    expect(unregister).not.toHaveBeenCalled();
  });
});
