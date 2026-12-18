import type {
  UserDto,
  UserPolicy,
} from "@jellyfin/sdk/lib/generated-client/models";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import type { ReactElement } from "react";
import { toast } from "sonner-native";
import { ServerDevicesPage } from "@/components/server-admin/ServerDevicesPage";
import { ServerNewUserPage } from "@/components/server-admin/ServerNewUserPage";
import { ServerUserPage } from "@/components/server-admin/ServerUserPage";
import { chooseAction } from "@/test-utils/actionSheet";
import { makeApi } from "@/test-utils/jellyfinApi";
import { appRouter } from "@/test-utils/stubModules";
import { apiAtom, userAtom } from "@/utils/atoms/api";

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
// The menu is drawn natively and has specs of its own.
jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: ({ trigger }: { trigger: unknown }) => trigger,
}));

const URL = "https://jellyfin.example.com";
const PROVIDERS = {
  AuthenticationProviderId: "a",
  PasswordResetProviderId: "p",
};

const person = (Id: string, policy: Partial<UserPolicy> = {}): UserDto => ({
  Id,
  Name: Id,
  Policy: { ...PROVIDERS, EnableAllFolders: true, ...policy },
});
const ADMIN = person("admin", { IsAdministrator: true });

let client: QueryClient;
afterEach(async () => {
  await cleanup();
  client.clear();
});

const setup = async (
  page: ReactElement,
  { now = person("ben") }: { now?: UserDto } = {},
) => {
  const api = makeApi();
  api.mock.onGet(`${URL}/Users`).reply(200, [ADMIN, person("ben")]);
  api.mock.onGet(`${URL}/Users/ben`).reply(200, now);
  api.mock.onGet(new RegExp(`${URL}/Library/MediaFolders`)).reply(200, {
    Items: [
      { Id: "lib1", Name: "Movies" },
      { Id: "lib2", Name: "Shows" },
    ],
  });
  api.mock.onGet(`${URL}/Localization/ParentalRatings`).reply(200, []);
  api.mock.onGet(new RegExp(`${URL}/Devices`)).reply(200, {
    Items: [
      { Id: "device-1", Name: "My phone" },
      { Id: "tv", Name: "Living room" },
    ],
  });
  api.mock.onPost(`${URL}/Users/New`).reply(200, { Id: "new-user" });
  api.mock.onPost().reply(204);
  api.mock.onDelete().reply(204);

  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, ADMIN);
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Number.POSITIVE_INFINITY },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>{page}</JotaiProvider>
    </QueryClientProvider>,
  );
  return api;
};

const bodies = (api: Awaited<ReturnType<typeof setup>>) =>
  api.mock.history.post.map(({ data }) => JSON.parse(data));

test("blocks a user without undoing what changed on the server meanwhile", async () => {
  const api = await setup(<ServerUserPage userId='ben' />, {
    now: person("ben", { EnableContentDownloading: false }),
  });
  await fireEvent(
    await screen.findByLabelText("server_admin.block_user"),
    "valueChange",
    true,
  );

  await waitFor(() => expect(api.mock.history.post).toHaveLength(1));
  expect(api.mock.history.post[0].url).toBe(`${URL}/Users/ben/Policy`);
  expect(bodies(api)[0]).toEqual({
    ...PROVIDERS,
    EnableAllFolders: true,
    EnableContentDownloading: false,
    IsDisabled: true,
  });
});

test("taking away all libraries starts from each of them", async () => {
  const api = await setup(<ServerUserPage userId='ben' />);
  await fireEvent(
    await screen.findByLabelText("server_admin.all_libraries"),
    "valueChange",
    false,
  );

  await waitFor(() => expect(api.mock.history.post).toHaveLength(1));
  expect(bodies(api)[0]).toMatchObject({
    EnableAllFolders: false,
    EnabledFolders: ["lib1", "lib2"],
  });
});

test("says so when the server refuses a change", async () => {
  const api = await setup(<ServerUserPage userId='ben' />);
  api.mock.resetHandlers();
  api.mock.onAny().reply(403);
  await fireEvent(
    await screen.findByLabelText("server_admin.block_user"),
    "valueChange",
    true,
  );
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith("server_admin.user_save_failed"),
  );
});

test("makes nobody an administrator before it is confirmed", async () => {
  const api = await setup(<ServerUserPage userId='ben' />);
  await fireEvent(
    await screen.findByLabelText("server_admin.administrator"),
    "valueChange",
    true,
  );
  expect(api.mock.history.post).toHaveLength(0);

  await act(async () => chooseAction(0));
  await waitFor(() =>
    expect(bodies(api)[0]).toMatchObject({ IsAdministrator: true }),
  );
});

test("administrators cannot lock themselves out", async () => {
  await setup(<ServerUserPage userId='admin' />);
  expect(await screen.findByText("server_admin.this_is_you")).toBeTruthy();
  expect(screen.queryByLabelText("server_admin.administrator")).toBeNull();
  expect(screen.queryByText("server_admin.set_password")).toBeNull();
  expect(screen.queryByText("server_admin.delete_user")).toBeNull();
});

test("deletes a user once confirmed, and leaves the page", async () => {
  const api = await setup(<ServerUserPage userId='ben' />);
  await fireEvent.press(await screen.findByText("server_admin.delete_user"));
  await act(async () => chooseAction(1));
  expect(api.mock.history.delete).toHaveLength(0);

  await fireEvent.press(screen.getByText("server_admin.delete_user"));
  await act(async () => chooseAction(0));
  await waitFor(() => expect(appRouter.back).toHaveBeenCalled());
  expect(api.mock.history.delete.map((r) => r.url)).toEqual([
    `${URL}/Users/ben`,
  ]);
});

test("sets a new password for someone else", async () => {
  const api = await setup(<ServerUserPage userId='ben' />);
  await fireEvent.changeText(
    await screen.findByPlaceholderText("server_admin.new_password"),
    "secret",
  );
  await fireEvent.press(screen.getByText("server_admin.set_password"));
  await waitFor(() => expect(bodies(api)).toEqual([{ NewPw: "secret" }]));
  expect(api.mock.history.post[0].url).toBe(`${URL}/Users/Password?userId=ben`);
});

test("opens a new user to set what they may do", async () => {
  const api = await setup(<ServerNewUserPage />);
  await fireEvent.changeText(
    screen.getByPlaceholderText("login.username_placeholder"),
    " Ada ",
  );
  await fireEvent.press(screen.getByText("server_admin.add_user"));
  await waitFor(() =>
    expect(appRouter.replace).toHaveBeenCalledWith(
      "/(auth)/(tabs)/(more)/server/users/new-user",
    ),
  );
  expect(bodies(api)).toEqual([{ Name: "Ada" }]);
});

test("signs out another device once confirmed, never this one", async () => {
  const api = await setup(<ServerDevicesPage />);
  await fireEvent.press(await screen.findByText("My phone"));
  await fireEvent.press(screen.getByText("Living room"));
  expect(api.mock.history.delete).toHaveLength(0);

  await act(async () => chooseAction(0));
  await waitFor(() =>
    expect(api.mock.history.delete.map((r) => r.url)).toEqual([
      `${URL}/Devices?id=tv`,
    ]),
  );
});
