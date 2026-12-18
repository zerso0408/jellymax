import type {
  UserDto,
  UserPolicy,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api/library-api";
import { getLocalizationApi } from "@jellyfin/sdk/lib/utils/api/localization-api";
import { getUserApi } from "@jellyfin/sdk/lib/utils/api/user-api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import { useAdminApi } from "@/hooks/useServerAdmin";
import { ratingLimits } from "@/utils/jellyfin/serverAdmin";
import { writeErrorLog } from "@/utils/log";

const usersKey = (basePath?: string) => ["server-admin", "users", basePath];

/** Every user of the server, in alphabetical order. */
export const useServerUsers = () => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: usersKey(api?.basePath),
    queryFn: async () => {
      const { data } = await getUserApi(api!).getUsers();
      const users = Array.isArray(data) ? data : [];
      return users.sort((a, b) => (a.Name ?? "").localeCompare(b.Name ?? ""));
    },
    enabled,
  });
};

/** The server's libraries, whatever the administrator may open themselves. */
export const useServerLibraries = () => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: ["server-admin", "libraries", api?.basePath],
    queryFn: async () =>
      (await getLibraryApi(api!).getMediaFolders({ isHidden: false })).data
        .Items ?? [],
    enabled,
  });
};

/** The parental rating limits the server knows, lowest first. */
export const useRatingLimits = () => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: ["server-admin", "ratings", api?.basePath],
    queryFn: async () => {
      const { data } = await getLocalizationApi(api!).getParentalRatings();
      return ratingLimits(Array.isArray(data) ? data : []);
    },
    enabled,
  });
};

export type PolicyChange = (policy: UserPolicy) => Partial<UserPolicy>;

/**
 * Changes to users. Each reports its own failure and resolves whether it
 * worked; asking first is up to the caller.
 */
export const useUserAdmin = () => {
  const { api } = useAdminApi();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);

  const refresh = useCallback(
    () =>
      queryClient.invalidateQueries({ queryKey: ["server-admin", "users"] }),
    [queryClient],
  );

  /**
   * Shows the change at once and sends it. The server only takes a whole
   * policy, so the change goes on top of the one it has now, not of the one
   * this page loaded: a right changed elsewhere meanwhile would be put back.
   * One at a time, or two quick switches would each undo the other.
   */
  const updatePolicy = useCallback(
    (userId: string, change: PolicyChange): Promise<boolean> => {
      if (!api) return Promise.resolve(false);
      queryClient.setQueryData<UserDto[]>(usersKey(api.basePath), (users) =>
        users?.map((user) =>
          user.Id === userId && user.Policy
            ? { ...user, Policy: { ...user.Policy, ...change(user.Policy) } }
            : user,
        ),
      );

      const send = async () => {
        try {
          const { data } = await getUserApi(api).getUserById({ userId });
          if (!data.Policy) throw new Error("The server sent no policy");
          await getUserApi(api).updateUserPolicy({
            userId,
            userPolicy: { ...data.Policy, ...change(data.Policy) },
          });
          return true;
        } catch (error) {
          writeErrorLog("Changing a user's policy failed", error);
          toast.error(t("server_admin.user_save_failed"));
          return false;
        } finally {
          waiting.current -= 1;
          // Only after the last one: an answer in between would flip the
          // switches still waiting back for a moment.
          if (waiting.current === 0) void refresh();
        }
      };
      waiting.current += 1;
      const sent = queue.current.then(send);
      queue.current = sent;
      return sent;
    },
    [api, queryClient, refresh, t],
  );

  const createUser = useCallback(
    async (name: string, password: string): Promise<string | undefined> => {
      if (!api) return undefined;
      try {
        const { data } = await getUserApi(api).createUserByName({
          createUserByName: { Name: name, Password: password || undefined },
        });
        await refresh();
        return data.Id;
      } catch (error) {
        writeErrorLog("Adding a user failed", error);
        toast.error(t("server_admin.create_user_failed"));
        return undefined;
      }
    },
    [api, refresh, t],
  );

  const setPassword = useCallback(
    async (userId: string, password: string): Promise<boolean> => {
      if (!api || !password) return false;
      try {
        await getUserApi(api).updateUserPassword({
          userId,
          updateUserPassword: { NewPw: password },
        });
        toast.success(t("server_admin.password_set"));
        return true;
      } catch (error) {
        writeErrorLog("Setting a user's password failed", error);
        toast.error(t("server_admin.password_failed"));
        return false;
      }
    },
    [api, t],
  );

  const deleteUser = useCallback(
    async (userId: string): Promise<boolean> => {
      if (!api) return false;
      try {
        await getUserApi(api).deleteUser({ userId });
        void refresh();
        return true;
      } catch (error) {
        writeErrorLog("Deleting a user failed", error);
        toast.error(t("server_admin.delete_user_failed"));
        return false;
      }
    },
    [api, refresh, t],
  );

  return { updatePolicy, createUser, setPassword, deleteUser };
};
