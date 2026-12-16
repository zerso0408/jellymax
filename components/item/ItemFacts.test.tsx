import { render, screen } from "@testing-library/react-native";
import { ItemFacts } from "./ItemFacts";

jest.mock("./ItemCredits", () => ({ ItemCredits: () => null }));

describe("ItemFacts", () => {
  it("lists studio, release, original title and country", async () => {
    await render(
      <ItemFacts
        item={{
          Name: "Kevin - Allein in New York",
          OriginalTitle: "Home Alone 2: Lost in New York",
          Studios: [{ Name: "20th Century Fox" }, { Name: "Hughes" }],
          PremiereDate: "1992-11-15T00:00:00.0000000Z",
          ProductionLocations: ["United States"],
        }}
      />,
    );
    expect(screen.getByText("item_card.facts.studios")).toBeTruthy();
    expect(screen.getByText("20th Century Fox, Hughes")).toBeTruthy();
    expect(screen.getByText("item_card.facts.released")).toBeTruthy();
    expect(screen.getByText("Home Alone 2: Lost in New York")).toBeTruthy();
    expect(screen.getByText("United States")).toBeTruthy();
  });

  it("leaves out an original title that is the name, and missing facts", async () => {
    await render(<ItemFacts item={{ Name: "Up", OriginalTitle: "Up" }} />);
    expect(screen.queryByText("item_card.facts.original_title")).toBeNull();
    expect(screen.queryByText("item_card.facts.studios")).toBeNull();
    expect(screen.queryByText("item_card.facts.released")).toBeNull();
  });
});
