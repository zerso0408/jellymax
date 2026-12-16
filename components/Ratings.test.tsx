import { render, screen } from "@testing-library/react-native";
import { Ratings } from "./Ratings";

jest.mock("./AwardsBadge", () => ({ AwardsBadge: () => null }));

// The phone's detail page showed the file's quality only in a section of
// technical details at the bottom; it now sits beside the ratings, as on TV.
describe("Ratings", () => {
  test("puts the file's formats after the ratings", async () => {
    await render(
      <Ratings
        item={{ OfficialRating: "FSK-6", CommunityRating: 6.5 }}
        formats={["1080p", "HDR10", "5.1"]}
      />,
    );

    for (const text of ["FSK-6", "6.5", "1080p", "HDR10", "5.1"]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  test("draws no format badges without formats", async () => {
    await render(<Ratings item={{ OfficialRating: "FSK-6" }} />);

    expect(screen.queryByText("1080p")).toBeNull();
  });
});
