import { useAppBadge } from "@/hooks/useAppBadge";

/** Keeps the number on the app icon at the notification center's unread count. */
export const AppBadge = () => {
  useAppBadge();
  return null;
};
