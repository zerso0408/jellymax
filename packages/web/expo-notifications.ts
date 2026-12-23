/**
 * expo-notifications for the web build.
 *
 * Metro resolves `expo-notifications` here when bundling for web
 * (metro.config.js). The package's own web build throws UnavailabilityError
 * from most of what the app calls (getLastNotificationResponseAsync,
 * setNotificationCategoryAsync, push tokens), and an unhandled one takes the
 * root layout down. The app has no web push, so this answers "not available"
 * everywhere: no permission, no token, no response, listeners that never fire.
 */

type Subscription = { remove: () => void };
const subscription = (): Subscription => ({ remove: () => {} });

const permissions = {
  status: "denied" as const,
  granted: false,
  canAskAgain: false,
  expires: "never" as const,
};

export const DEFAULT_ACTION_IDENTIFIER =
  "expo.modules.notifications.actions.DEFAULT";

export enum AndroidImportance {
  UNKNOWN = 0,
  UNSPECIFIED = 1,
  NONE = 2,
  MIN = 3,
  LOW = 4,
  DEFAULT = 5,
  HIGH = 6,
  MAX = 7,
}

export enum SchedulableTriggerInputTypes {
  CALENDAR = "calendar",
  DAILY = "daily",
  WEEKLY = "weekly",
  MONTHLY = "monthly",
  YEARLY = "yearly",
  DATE = "date",
  TIME_INTERVAL = "timeInterval",
}

/** Whether notifications exist at all here; the web build has none. */
export const isAvailable = false;

export const setNotificationHandler = (_handler: unknown) => {};
export const getPermissionsAsync = async () => permissions;
export const requestPermissionsAsync = async (_request?: unknown) =>
  permissions;
export const getExpoPushTokenAsync = async (_options?: unknown) => {
  throw new Error("Push notifications are not available on web.");
};
export const getDevicePushTokenAsync = getExpoPushTokenAsync;
export const getLastNotificationResponseAsync = async () => null;
export const getLastNotificationResponse = () => null;
export const addNotificationReceivedListener = (_listener: unknown) =>
  subscription();
export const addNotificationResponseReceivedListener = (_listener: unknown) =>
  subscription();
export const addPushTokenListener = (_listener: unknown) => subscription();
export const scheduleNotificationAsync = async (_request: unknown) => "";
export const cancelScheduledNotificationAsync = async (_id: string) => {};
export const dismissNotificationAsync = async (_id: string) => {};
export const dismissAllNotificationsAsync = async () => {};
export const setNotificationCategoryAsync = async (
  _identifier: string,
  _actions: unknown[],
  _options?: unknown,
) => null;
export const getNotificationChannelAsync = async (_id: string) => null;
export const setNotificationChannelAsync = async (
  _id: string,
  _channel: unknown,
) => null;
export const setBadgeCountAsync = async (_count: number) => false;
export const getBadgeCountAsync = async () => 0;
