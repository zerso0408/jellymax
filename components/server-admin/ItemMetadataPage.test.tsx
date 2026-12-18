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
// Number.prototype.bytesToReadable, which the app loads at startup.
import "@/augmentations";
import { ItemMetadataPage } from "@/components/server-admin/ItemMetadataPage";
import { ServerActivityPage } from "@/components/server-admin/ServerActivityPage";
import { ServerLogPage } from "@/components/server-admin/ServerLogPage";
import { chooseAction } from "@/test-utils/actionSheet";
import { makeApi } from "@/test-utils/jellyfinApi";
import { appRouter } from "@/test-utils/stubModules";
import { apiAtom, userAtom } from "@/utils/atoms/api";

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);

const URL = "https://jellyfin.example.com";
const ITEM = { Id: "1", Name: "Heat", Overview: "Cops", LockData: false };

let client: QueryClient;
afterEach(async () => {
  await cleanup();
  client.clear();
});

const setup = async (
  page: ReactElement,
  stub: (api: ReturnType<typeof makeApi>) => void,
) => {
  const api = makeApi();
  stub(api);
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, {
    Id: "admin",
    Policy: {
      IsAdministrator: true,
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
      <JotaiProvider store={store}>{page}</JotaiProvider>
    </QueryClientProvider>,
  );
  return Object.assign(api, { store });
};

const item = (api: ReturnType<typeof makeApi>) => {
  api.mock.onGet(new RegExp(`${URL}/Items/1`)).replyOnce(200, ITEM);
  // What a scan found after the page opened.
  api.mock
    .onGet(new RegExp(`${URL}/Items/1`))
    .reply(200, { ...ITEM, CriticRating: 88 });
  api.mock.onPost().reply(204);
};

test("saves a new title on top of the item as the server has it now", async () => {
  const api = await setup(<ItemMetadataPage itemId='1' />, item);
  await fireEvent.changeText(
    await screen.findByLabelText("server_admin.field_name"),
    "Heat 2",
  );
  await fireEvent.press(screen.getByText("server_admin.save_metadata"));

  await waitFor(() => expect(appRouter.back).toHaveBeenCalled());
  expect(api.mock.history.post[0].url).toBe(`${URL}/Items/1`);
  expect(JSON.parse(api.mock.history.post[0].data)).toEqual({
    ...ITEM,
    CriticRating: 88,
    Name: "Heat 2",
  });
});

test("keeps what was typed when the app moves to the server's other address", async () => {
  const { store } = await setup(<ItemMetadataPage itemId='1' />, item);
  await fireEvent.changeText(
    await screen.findByLabelText("server_admin.field_name"),
    "Heat 2",
  );
  const other = makeApi();
  Object.defineProperty(other, "basePath", {
    value: "https://home.example.com",
  });
  // Still on its way, which is when the form would go.
  other.mock.onGet().reply(() => new Promise(() => {}));
  await act(async () => store.set(apiAtom, other));
  expect(screen.getByDisplayValue("Heat 2")).toBeTruthy();
});

test("sends nothing for a year that is none", async () => {
  const api = await setup(<ItemMetadataPage itemId='1' />, item);
  await fireEvent.changeText(
    await screen.findByLabelText("server_admin.field_year"),
    "95",
  );
  await fireEvent.press(screen.getByText("server_admin.save_metadata"));
  expect(toast.error).toHaveBeenCalledWith("server_admin.invalid_year");
  expect(api.mock.history.post).toHaveLength(0);
});

test("adds what is missing at once, replaces everything only once confirmed", async () => {
  const api = await setup(<ItemMetadataPage itemId='1' />, item);
  await fireEvent.press(
    await screen.findByText("server_admin.refresh_missing"),
  );
  await waitFor(() => expect(api.mock.history.post).toHaveLength(1));
  expect(api.mock.history.post[0].url).toContain("replaceAllMetadata=false");

  await fireEvent.press(screen.getByText("server_admin.refresh_replace"));
  expect(api.mock.history.post).toHaveLength(1);
  await act(async () => chooseAction(0));
  await waitFor(() => expect(api.mock.history.post).toHaveLength(2));
  expect(api.mock.history.post[1].url).toContain("replaceAllMetadata=true");
});

test("shows only the problems of a log when asked", async () => {
  await setup(<ServerLogPage name='a.log' />, (api) => {
    api.mock
      .onGet(`${URL}/System/Logs`)
      .reply(200, [{ Name: "a.log", Size: 100 }]);
    api.mock
      .onGet(`${URL}/System/Logs/Log?name=a.log`)
      .reply(
        200,
        "[2026-12-18 20:06:11.123 +01:00] [INF] [1] Fine\n[2026-12-18 20:06:12.000 +01:00] [ERR] [1] Broken",
      );
  });
  expect(await screen.findByText("Fine")).toBeTruthy();

  await fireEvent(
    screen.getByLabelText("server_admin.only_problems"),
    "valueChange",
    true,
  );
  expect(screen.queryByText("Fine")).toBeNull();
  expect(screen.getByText("Broken")).toBeTruthy();
});

test("does not load a log too large for a phone", async () => {
  const api = await setup(<ServerLogPage name='a.log' />, (api) => {
    api.mock
      .onGet(`${URL}/System/Logs`)
      .reply(200, [{ Name: "a.log", Size: 900_000_000 }]);
  });
  expect(await screen.findByText("server_admin.log_too_large")).toBeTruthy();
  expect(api.mock.history.get).toHaveLength(1);
});

test("shows the activity log", async () => {
  await setup(<ServerActivityPage />, (api) => {
    api.mock
      .onGet(new RegExp(`${URL}/System/ActivityLog/Entries`))
      .reply(200, { Items: [{ Id: 1, Name: "Ben signed in" }] });
  });
  expect(await screen.findByText("Ben signed in")).toBeTruthy();
});
