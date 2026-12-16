import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import {
  HOME_SCREEN_SECTION_TYPES_PATH,
  HOME_SCREEN_USER_SETTINGS_PATH,
} from "@/utils/homeScreenSettings";
import { HomeScreenSettings } from "./HomeScreenSettings";

const USER_ID = "f137a2dd21bbc1b99aa5c0f6bf02a805";

const mockPluginGet = jest.fn();
const mockPluginPost = jest.fn();

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) =>
      values?.name ? `${key}: ${values.name}` : key,
    i18n: { language: "de" },
  }),
}));
jest.mock("@/utils/jellyfin/acceptLanguage", () => ({
  getAcceptLanguage: () => "de-DE",
}));
jest.mock("@/utils/atoms/api", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    apiAtom: atom({
      basePath: "http://jellyfin.test",
      pluginGet: (...args: unknown[]) => mockPluginGet(...args),
      pluginPost: (...args: unknown[]) => mockPluginPost(...args),
    }),
    userAtom: atom({ Id: "f137a2dd21bbc1b99aa5c0f6bf02a805" }),
  };
});

const serve = () => {
  mockPluginGet.mockImplementation(async (url: string) =>
    url === HOME_SCREEN_SECTION_TYPES_PATH
      ? {
          data: {
            Items: [
              {
                Section: "ContinueWatching",
                DisplayText: "Weiter ansehen",
                OrderIndex: 0,
              },
              { Section: "NextUp", DisplayText: "Als Nächstes", OrderIndex: 1 },
              {
                Section: "WatchAgain",
                DisplayText: "Nochmal ansehen",
                OrderIndex: 2,
              },
            ],
          },
        }
      : {
          data: {
            UserId: USER_ID,
            EnabledSections: ["ContinueWatching", "NextUp"],
            LockedSections: ["ContinueWatching"],
            DefaultEnabledSections: ["ContinueWatching", "NextUp"],
          },
        },
  );
  mockPluginPost.mockResolvedValue({ data: undefined });
};

const lastSaved = () => mockPluginPost.mock.lastCall?.[1];

describe("HomeScreenSettings", () => {
  beforeEach(() => {
    mockPluginGet.mockReset();
    mockPluginPost.mockReset();
    serve();
  });

  it("lists the rows in the user's language, the admin's locked ones marked", async () => {
    await render(<HomeScreenSettings />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Weiter ansehen")).toBeTruthy();
    expect(screen.getByText("Als Nächstes")).toBeTruthy();
    expect(screen.getByText("home.settings.home_screen.locked")).toBeTruthy();
    expect(mockPluginGet).toHaveBeenCalledWith(HOME_SCREEN_SECTION_TYPES_PATH, {
      params: { language: "de", forUser: true },
    });
  });

  it("saves a row turned on", async () => {
    await render(<HomeScreenSettings />, { wrapper: QueryWrapper });

    fireEvent(
      await screen.findByLabelText("Nochmal ansehen"),
      "valueChange",
      true,
    );

    await waitFor(() =>
      expect(mockPluginPost).toHaveBeenCalledWith(
        HOME_SCREEN_USER_SETTINGS_PATH,
        expect.objectContaining({
          EnabledSections: ["ContinueWatching", "NextUp", "WatchAgain"],
        }),
      ),
    );
  });

  it("saves a row moved up in its new place", async () => {
    await render(<HomeScreenSettings />, { wrapper: QueryWrapper });

    fireEvent.press(
      await screen.findByLabelText(
        "home.settings.home_screen.move_up: Nochmal ansehen",
      ),
    );

    await waitFor(() =>
      expect(lastSaved()?.SectionOrder).toEqual([
        "ContinueWatching",
        "WatchAgain",
        "NextUp",
      ]),
    );
  });

  it("offers no switch for a locked row", async () => {
    await render(<HomeScreenSettings />, { wrapper: QueryWrapper });

    await screen.findByText("Weiter ansehen");
    expect(screen.queryByLabelText("Weiter ansehen")).toBeNull();
  });

  it("goes back to the server's default", async () => {
    await render(<HomeScreenSettings />, { wrapper: QueryWrapper });

    fireEvent.press(await screen.findByText("home.settings.home_screen.reset"));

    await waitFor(() =>
      expect(lastSaved()).toEqual(
        expect.objectContaining({
          EnabledSections: ["ContinueWatching", "NextUp"],
          SectionOrder: [],
        }),
      ),
    );
  });
});
