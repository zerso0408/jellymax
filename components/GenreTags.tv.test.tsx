import { render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

jest.mock(
  "@/constants/TVTypography",
  () => jest.requireActual("@/test-utils/stubModules").emptyTVTypographyModule,
);

import { Badge } from "./Badge";
import { GenreTags } from "./GenreTags";

beforeEach(() => {
  jest.spyOn(Platform, "isTV", "get").mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("the TV detail header", () => {
  it("shows the genres as one line, not a chip each", async () => {
    await render(<GenreTags genres={["Animation", "Familie", "Komödie"]} />);
    expect(screen.getByTestId("tv-genre-line")).toHaveTextContent(
      "Animation • Familie • Komödie",
    );
  });

  it("shows no genre line without genres", async () => {
    await render(<GenreTags genres={[]} />);
    expect(screen.queryByTestId("tv-genre-line")).toBeNull();
  });

  it("shows a fact as plain text, with no panel behind it", async () => {
    await render(<Badge text='1080p' variant='gray' />);
    expect(screen.getByText("1080p")).toBeTruthy();
    expect(screen.queryByTestId("tv-glass")).toBeNull();
  });
});
