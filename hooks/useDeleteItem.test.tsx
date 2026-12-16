import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { Alert, type AlertButton } from "react-native";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useDeleteItem } from "./useDeleteItem";

const ITEM_URL = "https://jellyfin.example.com/Items/movie-1";

const MOVIE: BaseItemDto = { Id: "movie-1", Type: "Movie", Name: "Heat" };

const setup = async ({ admin }: { admin: boolean }) => {
  const api = makeApi();
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, {
    Id: "user-1",
    Policy: {
      IsAdministrator: admin,
      AuthenticationProviderId: "",
      PasswordResetProviderId: "",
    },
  });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>{children}</JotaiProvider>
    </QueryClientProvider>
  );
  const { result } = await renderHook(() => useDeleteItem(), { wrapper });
  return { api, result };
};

const buttonsOf = (alert: jest.SpyInstance) =>
  alert.mock.calls[0][2] as AlertButton[];

let alert: jest.SpyInstance;
beforeEach(() => {
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

test("only an administrator is offered the deletion", async () => {
  const user = await setup({ admin: false });
  expect(user.result.current.canDelete(MOVIE)).toBe(false);

  const admin = await setup({ admin: true });
  expect(admin.result.current.canDelete(MOVIE)).toBe(true);
  // Nothing that is not media, such as a person, even for an administrator.
  expect(
    admin.result.current.canDelete({ Id: "p", Type: "Person", Name: "Al" }),
  ).toBe(false);
});

test("asks first, naming the item, and deletes nothing on cancel", async () => {
  const { api, result } = await setup({ admin: true });
  let deleted: Promise<boolean> | undefined;
  await act(async () => {
    deleted = result.current.confirmDelete(MOVIE);
  });

  expect(alert.mock.calls[0][0]).toBe(
    "item_card.delete_from_server_confirm_title",
  );
  const cancel = buttonsOf(alert).find((b) => b.style === "cancel");
  await act(async () => cancel?.onPress?.());

  await expect(deleted).resolves.toBe(false);
  expect(api.mock.history.delete).toHaveLength(0);
});

test("deletes the item from the server once confirmed", async () => {
  const { api, result } = await setup({ admin: true });
  api.mock.onDelete(ITEM_URL).reply(204);
  let deleted: Promise<boolean> | undefined;
  await act(async () => {
    deleted = result.current.confirmDelete(MOVIE);
  });

  const confirm = buttonsOf(alert).find((b) => b.style === "destructive");
  await act(async () => confirm?.onPress?.());

  await expect(deleted).resolves.toBe(true);
  expect(api.mock.history.delete.map((r) => r.url)).toEqual([ITEM_URL]);
});

test("says so when the server refuses", async () => {
  const { api, result } = await setup({ admin: true });
  api.mock.onDelete(ITEM_URL).reply(403);
  let deleted: Promise<boolean> | undefined;
  await act(async () => {
    deleted = result.current.confirmDelete(MOVIE);
  });

  const confirm = buttonsOf(alert).find((b) => b.style === "destructive");
  await act(async () => confirm?.onPress?.());

  await expect(deleted).resolves.toBe(false);
  expect(alert).toHaveBeenLastCalledWith("item_card.delete_from_server_failed");
});
