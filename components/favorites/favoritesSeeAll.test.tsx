import { act, render, screen, waitFor } from "@testing-library/react-native";
import FavoritesSeeAllScreen from "@/app/(auth)/(tabs)/(more)/favorites/see-all";
import type { TitleFilters } from "@/hooks/useTitleFilters";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { makeApi } from "@/test-utils/jellyfinApi";
import { createPerfWrapper } from "@/test-utils/queryWrapper";

jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouter").expoRouterModule,
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ type: "Movie", title: "Films" }),
}));
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/hooks/useServerVersion", () => ({
  useServerVersion: () => "12.0.0",
}));
jest.mock("@shopify/flash-list", () => {
  const { View } = jest.requireActual("react-native");
  return {
    FlashList: ({ ListHeaderComponent }: { ListHeaderComponent: unknown }) => (
      <View testID='list'>{ListHeaderComponent as never}</View>
    ),
  };
});
jest.mock("@/components/cards/useCardGrid", () => ({
  useCardGrid: () => ({ data: [], rowGap: 0, actionSheet: null }),
}));
let mockFilters: TitleFilters;
jest.mock("@/components/filters/TitleFilterHeader", () => ({
  TitleFilterHeader: ({ filters }: { filters: TitleFilters }) => {
    mockFilters = filters;
    return null;
  },
}));

// The filters carry a `filters` list of their own, which would take the place
// of the one that makes this a list of favorites.
test("a filtered list still holds favorites only", async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews/).reply(200, { Items: [] });
  api.mock.onGet(/\/Items\?/).reply(200, { Items: [] });
  const { Wrapper } = createPerfWrapper((store) => {
    store.set(apiAtom, api);
    store.set(userAtom, { Id: "viewer" });
  });
  await render(<FavoritesSeeAllScreen />, { wrapper: Wrapper });
  await screen.findByTestId("list");
  const requests = () =>
    api.mock.history.get
      .filter(({ url }) => url?.includes("/Items?"))
      .map(({ url }) => new URL(url!).searchParams);
  await waitFor(() => expect(requests()).toHaveLength(1));
  expect(requests()[0].get("filters")).toBe("IsFavorite");

  await act(async () =>
    mockFilters.entries.find(({ key }) => key === "resolution")?.set(["4k"]),
  );

  await waitFor(() => expect(requests()).toHaveLength(2));
  expect(requests()[1].get("filters")).toBe("IsFavorite");
  expect(requests()[1].get("is4K")).toBe("true");
});
