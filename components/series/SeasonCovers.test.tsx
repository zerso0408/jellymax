import { fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { apiAtom } from "@/providers/JellyfinProvider";
import type { makeApi } from "@/test-utils/jellyfinApi";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { appRouter } from "@/test-utils/stubModules";
import { SeasonCovers } from "./SeasonCovers";

jest.mock("expo-router", () => ({
  useSegments: () => ["(auth)", "(tabs)", "(home)"],
}));
jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock(
  "@/providers/JellyfinProvider",
  () =>
    jest.requireActual("@/test-utils/jellyfinProvider").jellyfinProviderModule,
);
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => ({}),
}));
jest.mock(
  "@/components/common/ServerImage",
  () => jest.requireActual("@/test-utils/serverImage").serverImageModule,
);

const api = createStore().get(apiAtom) as ReturnType<typeof makeApi>;

beforeEach(() => {
  appRouter.push.mockClear();
  api.mock.reset();
  api.mock.onGet(/\/Shows\/series-1\/Seasons/).reply(200, {
    Items: [
      {
        Id: "season-1",
        Type: "Season",
        Name: "Staffel 1",
        SeriesId: "series-1",
      },
      {
        Id: "season-2",
        Type: "Season",
        Name: "Staffel 2",
        SeriesId: "series-1",
      },
    ],
  });
});

describe("SeasonCovers", () => {
  test("opens a season's own page, not the series page", async () => {
    await render(
      <QueryWrapper>
        <JotaiProvider store={createStore()}>
          <SeasonCovers series={{ Id: "series-1", Type: "Series" }} />
        </JotaiProvider>
      </QueryWrapper>,
    );

    fireEvent.press(await screen.findByText("Staffel 2"));
    expect(appRouter.push).toHaveBeenCalledWith({
      pathname: "/seasons/[seasonId]",
      params: { seasonId: "season-2" },
    });
  });
});
