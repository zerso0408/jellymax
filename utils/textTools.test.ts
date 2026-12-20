import { plainText, tc } from "@/utils/textTools";

describe("plainText", () => {
  it("leaves a description without markup as it is", () => {
    expect(plainText("Born in Ohio. Married twice.")).toBe(
      "Born in Ohio. Married twice.",
    );
  });

  // upstream #1306: person overviews from metadata providers carry HTML.
  it("shows the text of a description written in HTML, without its tags", () => {
    expect(
      plainText(
        '<p>An <b>American</b> actor, see <a href="https://example.org">Wikipedia</a>.</p>',
      ),
    ).toBe("An American actor, see Wikipedia.");
  });

  it("keeps the paragraphs and line breaks as new lines", () => {
    expect(plainText("<p>First.</p><p>Second.<br/>Third.</p>")).toBe(
      "First.\n\nSecond.\nThird.",
    );
  });

  it("decodes the entities the markup escapes", () => {
    expect(
      plainText("Tom &amp; Jerry &quot;live&quot; &#39;95 &lt;3&nbsp;!"),
    ).toBe('Tom & Jerry "live" \'95 <3 !');
  });

  it("answers an empty text for no text", () => {
    expect(plainText(undefined)).toBe("");
    expect(plainText(null)).toBe("");
  });

  it("keeps a lone angle bracket that opens no tag", () => {
    expect(plainText("Rated 3 < 5 by critics")).toBe("Rated 3 < 5 by critics");
  });
});

describe("tc", () => {
  it("truncates a text longer than the limit", () => {
    expect(tc("abcdef", 3)).toBe("abc...");
  });
});
