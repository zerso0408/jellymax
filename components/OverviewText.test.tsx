import { render, screen } from "@testing-library/react-native";
import { OverviewText } from "@/components/OverviewText";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe("OverviewText", () => {
  // upstream #1306: a biography in HTML showed its tags.
  it("shows an overview written in HTML as text", async () => {
    await render(
      <OverviewText
        text='<p>An <a href="https://example.org">actor</a>.</p>'
        characterLimit={500}
      />,
    );
    expect(screen.getByText("An actor.")).toBeTruthy();
    expect(screen.queryByText(/<a href/)).toBeNull();
  });

  it("offers more only when the readable text is longer than the limit", async () => {
    await render(
      <OverviewText text='<p><b>Short.</b></p>' characterLimit={10} />,
    );
    expect(screen.queryByText("item_card.show_more")).toBeNull();
  });
});
