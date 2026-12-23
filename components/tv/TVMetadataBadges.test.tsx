import { render, screen, within } from "@testing-library/react-native";
import { Text } from "react-native";

jest.mock(
  "@/constants/TVTypography",
  () => jest.requireActual("@/test-utils/stubModules").emptyTVTypographyModule,
);

import { TVMetadataBadges } from "./TVMetadataBadges";

describe("TVMetadataBadges", () => {
  it("puts the facts in a fixed order with a dot between them", async () => {
    await render(
      <TVMetadataBadges
        year={2018}
        duration='1h 25m'
        endsAt='Endet um 22:14'
        officialRating='FSK-0'
        communityRating={6.94}
        formats={["1080p"]}
      />,
    );
    const facts = within(screen.getByTestId("tv-metadata-facts"))
      .getAllByText(/.+/)
      .map((node) => node.props.children);
    expect(facts).toEqual([
      2018,
      "•",
      "1h 25m",
      "•",
      "FSK-0",
      "•",
      "6.9",
      "•",
      "1080p",
    ]);
  });

  it("keeps the end time and the awards out of the facts, in a line under them", async () => {
    await render(
      <TVMetadataBadges
        year={2018}
        endsAt='Endet um 22:14'
        trailing={<Text>2 Nominierungen</Text>}
      />,
    );
    const notes = within(screen.getByTestId("tv-metadata-notes"));
    expect(notes.getByText("Endet um 22:14")).toBeTruthy();
    expect(notes.getByText("2 Nominierungen")).toBeTruthy();
    expect(
      within(screen.getByTestId("tv-metadata-facts")).queryByText(
        "Endet um 22:14",
      ),
    ).toBeNull();
  });

  it("draws no notes line with nothing to note", async () => {
    await render(<TVMetadataBadges year={2018} />);
    expect(screen.queryByTestId("tv-metadata-notes")).toBeNull();
  });
});
