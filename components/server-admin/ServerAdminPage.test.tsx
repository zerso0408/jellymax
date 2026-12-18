import type { TaskInfo } from "@jellyfin/sdk/lib/generated-client/models";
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
import { toast } from "sonner-native";
// Number.prototype.bytesToReadable, which the app loads at startup.
import "@/augmentations";
import { ServerAdminPage } from "@/components/server-admin/ServerAdminPage";
import { chooseAction } from "@/test-utils/actionSheet";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/utils/atoms/api"),
);

const URL = "https://jellyfin.example.com";
const SCAN: TaskInfo = {
  Id: "scan",
  Key: "RefreshLibrary",
  Name: "Scan library",
  State: "Idle",
};

let client: QueryClient;
afterEach(async () => {
  // The page polls: no timer of it may outlive the test.
  await cleanup();
  client.clear();
});

const setup = async ({
  admin = true,
  task = SCAN,
  infoStatus = 200,
}: {
  admin?: boolean;
  task?: TaskInfo;
  infoStatus?: number;
} = {}) => {
  const api = makeApi();
  api.mock
    .onGet(`${URL}/System/Info`)
    .reply(infoStatus, { ServerName: "Attic", Version: "12.0.0" });
  // A server before 10.11 has no such route.
  api.mock.onGet(`${URL}/System/Info/Storage`).reply(404);
  api.mock.onGet(new RegExp(`${URL}/ScheduledTasks`)).reply(200, [task]);
  api.mock.onGet(new RegExp(`${URL}/Sessions`)).reply(200, []);
  api.mock.onPost().reply(204);
  api.mock.onDelete().reply(204);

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
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Number.POSITIVE_INFINITY },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <JotaiProvider store={store}>
        <ServerAdminPage />
      </JotaiProvider>
    </QueryClientProvider>,
  );
  return api;
};

test("shows the server, without disks when it cannot tell them", async () => {
  await setup();

  expect(await screen.findByText("Attic")).toBeTruthy();
  expect(screen.getByText("Jellyfin 12.0.0")).toBeTruthy();
  expect(screen.getByText("server_admin.online")).toBeTruthy();
  expect(screen.queryByText("server_admin.storage")).toBeNull();
});

test("says so when the server does not answer", async () => {
  await setup({ infoStatus: 503 });
  expect(await screen.findByText("server_admin.unreachable")).toBeTruthy();
});

test("asks the server nothing for anyone but an administrator", async () => {
  const api = await setup({ admin: false });
  await act(async () => {});
  expect(api.mock.history.get).toHaveLength(0);
});

test("starts the library scan, and stops a running one", async () => {
  const idle = await setup();
  await fireEvent.press(
    await screen.findByLabelText("server_admin.start_task"),
  );
  await waitFor(() =>
    expect(idle.mock.history.post.map((r) => r.url)).toEqual([
      `${URL}/ScheduledTasks/Running/scan`,
    ]),
  );
  await screen.unmount();
  client.clear();

  const running = await setup({ task: { ...SCAN, State: "Running" } });
  await fireEvent.press(await screen.findByLabelText("server_admin.stop_task"));
  await waitFor(() =>
    expect(running.mock.history.delete.map((r) => r.url)).toEqual([
      `${URL}/ScheduledTasks/Running/scan`,
    ]),
  );
});

test("restarts the server only once confirmed", async () => {
  const api = await setup();
  await screen.findByText("Attic");

  await fireEvent.press(screen.getByText("server_admin.restart"));
  await act(async () => chooseAction(1));
  expect(api.mock.history.post).toHaveLength(0);

  await fireEvent.press(screen.getByText("server_admin.restart"));
  await act(async () => chooseAction(0));
  await waitFor(() =>
    expect(api.mock.history.post.map((r) => r.url)).toEqual([
      `${URL}/System/Restart`,
    ]),
  );
  expect(toast.success).toHaveBeenCalledWith("server_admin.restarting");
});
