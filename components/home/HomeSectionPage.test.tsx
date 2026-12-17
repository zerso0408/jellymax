import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { HOME_SECTION_PAGE_MAX_ITEMS } from "@/constants/HomeLayout";
import { makeItems } from "@/test-utils/baseItems";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import {
  type HomeSectionPage as HomeSectionPageState,
  homeSectionPageAtom,
} from "@/utils/atoms/homeSection";
import { HomeSectionPage, matchesSectionSearch } from "./HomeSectionPage";

// The header's search field: the page hands it its options, the spec types.
const mockNavigation = { setOptions: jest.fn() };
const setOptions = mockNavigation.setOptions;
jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouter").expoRouterModule,
  useNavigation: () => mockNavigation,
}));

// The cards need the session; the order of the titles is what is tested.
jest.mock("@/components/cards/useCardGrid", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    useCardGrid: ({ items }: { items: BaseItemDto[] }) => ({
      data: items.map((item) => ({ id: item.Id, title: item.Name })),
      renderItem: ({ item }: { item: { id: string; title: string } }) => (
        <Text testID='section-card'>{item.title}</Text>
      ),
      keyExtractor: (card: { id: string }) => card.id,
      rowGap: 8,
      actionSheet: null,
    }),
  };
});

// Every cell, so a spec reads the whole order; Jest has no layout to window it.
jest.mock("@shopify/flash-list", () => {
  const { View } = jest.requireActual("react-native");
  return {
    FlashList: ({
      data,
      renderItem,
      ListHeaderComponent,
      ListEmptyComponent,
    }: {
      data: unknown[];
      renderItem: (info: { item: unknown; index: number }) => ReactNode;
      ListHeaderComponent?: ReactNode;
      ListEmptyComponent?: ReactNode;
    }) => (
      <View>
        {ListHeaderComponent}
        {data.length === 0
          ? ListEmptyComponent
          : data.map((item, index) => (
              <View key={index}>{renderItem({ item, index })}</View>
            ))}
      </View>
    ),
  };
});

jest.mock("@/components/search/SearchSortMenu", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    SearchSortMenu: ({
      sorts,
      onSort,
      onOrder,
      order,
    }: {
      sorts: { value: string; label: string }[];
      onSort: (value: string) => void;
      onOrder: (value: string) => void;
      order?: string;
    }) => (
      <>
        {sorts.map((sort) => (
          <Pressable key={sort.value} onPress={() => onSort(sort.value)}>
            <Text>{`sort ${sort.label}`}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => onOrder(order === "asc" ? "desc" : "asc")}>
          <Text>flip order</Text>
        </Pressable>
      </>
    ),
  };
});

const renderPage = async (section: HomeSectionPageState | null) => {
  const store = createStore();
  store.set(homeSectionPageAtom, section);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <JotaiProvider store={store}>
      <QueryWrapper>{children}</QueryWrapper>
    </JotaiProvider>
  );
  await render(<HomeSectionPage />, { wrapper: Wrapper });
};

const titles = () =>
  screen.getAllByTestId("section-card").map((card) => card.props.children);

const typeInSearch = async (text: string) => {
  const options = setOptions.mock.calls.at(-1)?.[0];
  await act(async () =>
    options.headerSearchBarOptions.onChangeText({ nativeEvent: { text } }),
  );
};

const rowOf = (items: BaseItemDto[], pageSize = 10) => ({
  title: "Christmas",
  queryKey: ["home", "custom", "xmas"],
  pageSize,
  queryFn: jest.fn(async ({ pageParam = 0 }: { pageParam?: number }) =>
    items.slice(pageParam, pageParam + pageSize),
  ),
});

beforeEach(() => setOptions.mockClear());

describe("HomeSectionPage", () => {
  it("names itself after the row and loads all of it", async () => {
    const row = rowOf(makeItems(25, "Film"));
    await renderPage(row);

    await waitFor(() => expect(titles()).toHaveLength(25));
    expect(row.queryFn).toHaveBeenCalledTimes(3);
    expect(setOptions).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Christmas" }),
    );
    // The row's own order, until another sort is picked.
    expect(titles()[0]).toBe("Film 0");
  });

  it("stops loading at the cap", async () => {
    const row = rowOf(makeItems(HOME_SECTION_PAGE_MAX_ITEMS + 50), 100);
    await renderPage(row);
    await waitFor(() =>
      expect(titles()).toHaveLength(HOME_SECTION_PAGE_MAX_ITEMS),
    );
  });

  it("finds a title from the header's search", async () => {
    await renderPage(
      rowOf([
        { Id: "1", Name: "Amélie" },
        { Id: "2", Name: "Home Alone" },
        { Id: "3", Name: "Pilot", SeriesName: "Elf Stories" },
      ]),
    );
    await waitFor(() => expect(titles()).toHaveLength(3));

    await typeInSearch("amelie");
    expect(titles()).toEqual(["Amélie"]);

    await typeInSearch("elf");
    expect(titles()).toEqual(["Pilot"]);

    await typeInSearch("nothing like it");
    expect(screen.queryAllByTestId("section-card")).toHaveLength(0);
  });

  it("sorts by name A to Z, then the other way round", async () => {
    await renderPage(
      rowOf([
        { Id: "1", Name: "Cars" },
        { Id: "2", Name: "Avatar" },
        { Id: "3", Name: "Brave" },
      ]),
    );
    await waitFor(() => expect(titles()).toHaveLength(3));

    await fireEvent.press(screen.getByText("sort search.library_sort.Name"));
    expect(titles()).toEqual(["Avatar", "Brave", "Cars"]);

    await fireEvent.press(screen.getByText("flip order"));
    expect(titles()).toEqual(["Cars", "Brave", "Avatar"]);
  });

  it("sorts by rating highest first", async () => {
    await renderPage(
      rowOf([
        { Id: "1", Name: "Low", CommunityRating: 4 },
        { Id: "2", Name: "High", CommunityRating: 9 },
        { Id: "3", Name: "None" },
      ]),
    );
    await waitFor(() => expect(titles()).toHaveLength(3));

    await fireEvent.press(
      screen.getByText("sort search.library_sort.CommunityRating"),
    );
    expect(titles()).toEqual(["High", "Low", "None"]);
  });

  it("says so when opened with no row, as after a restart", async () => {
    await renderPage(null);
    expect(screen.getByText("home.no_items")).toBeTruthy();
  });
});

describe("matchesSectionSearch", () => {
  it("matches every title on an empty search", () => {
    expect(matchesSectionSearch({ Name: "Up" }, "  ")).toBe(true);
  });

  it("ignores case and accents", () => {
    expect(matchesSectionSearch({ Name: "Pokémon" }, "POKEMON")).toBe(true);
  });
});
