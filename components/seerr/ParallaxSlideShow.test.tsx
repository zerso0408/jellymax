import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { SEERR_WEB_BACKDROP_DURATION_MS } from "@/constants/Seerr";
import { stubReactNative } from "@/test-utils/reactNative";
import ParallaxSlideShow from "./ParallaxSlideShow";

jest.mock("@/hooks/useSafeAreaInsets", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/components/ParallaxPage", () => ({
  ParallaxScrollView: ({
    children,
    headerImage,
  }: {
    children: React.ReactNode;
    headerImage: React.ReactNode;
  }) => [headerImage, children],
}));

afterEach(() => jest.restoreAllMocks());

// Three posters of a phone's size stood far apart across a browser window.
test.each([
  ["web", true],
  ["android", false],
] as const)(
  "on %s a large window sizes the posters to its columns: %s",
  async (OS, sized) => {
    stubReactNative({ OS });
    const renderItem = jest.fn((item: string) => <Text>{item}</Text>);
    await render(
      <ParallaxSlideShow
        data={["Vaiana"]}
        images={[]}
        listHeader=''
        keyExtractor={(item) => item}
        renderItem={renderItem}
      />,
    );
    expect(renderItem).toHaveBeenCalledWith(
      "Vaiana",
      0,
      sized ? expect.any(Number) : undefined,
    );
    expect(!!screen.queryByTestId("web-top-shade")).toBe(sized);
  },
);

test("in the browser a backdrop stays its time, and one that is missing has no turn", async () => {
  jest.useFakeTimers();
  stubReactNative({ OS: "web" });
  await render(
    <ParallaxSlideShow
      data={[]}
      images={["a.jpg", undefined as unknown as string, "b.jpg"]}
      listHeader=''
      keyExtractor={String}
      renderItem={() => null}
    />,
  );
  const shown = () => {
    const { source } = screen.getByTestId("web-backdrop").props;
    return [source].flat()[0].uri;
  };
  await act(() => jest.advanceTimersByTime(SEERR_WEB_BACKDROP_DURATION_MS - 1));
  expect(shown()).toBe("a.jpg");
  await act(() => jest.advanceTimersByTime(1));
  expect(shown()).toBe("b.jpg");
  jest.useRealTimers();
});
