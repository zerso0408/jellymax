import {
  epubRootfilePath,
  parseEpub,
  parseNavToc,
  parseNcxToc,
  resolveEpubHref,
  tagAttributes,
} from "./epub";
import { withReaderViewport } from "./epubFiles";

const CONTAINER = `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

const OPF = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Der Prozess</dc:title>
    <dc:creator id="a">Franz Kafka</dc:creator>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover" href="Text/cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="c1" href="Text/Kapitel%201.xhtml" media-type="application/xhtml+xml"/>
    <item id="note" href="Text/note.xhtml" media-type="application/xhtml+xml"/>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="cover"/>
    <itemref idref="c1"/>
    <itemref idref="note" linear="no"/>
  </spine>
</package>`;

const NAV = `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<body>
  <nav epub:type="landmarks"><ol><li><a href="Text/cover.xhtml">Cover</a></li></ol></nav>
  <nav epub:type="toc" id="toc">
    <ol>
      <li><a href="Text/cover.xhtml">Titel</a></li>
      <li><a href="Text/Kapitel%201.xhtml#start"><span>Verhaftung</span></a>
        <ol><li><a href="Text/Kapitel%201.xhtml#s2">Gespräch</a></li></ol>
      </li>
    </ol>
  </nav>
</body></html>`;

const NCX = `<ncx><navMap>
  <navPoint id="p1"><navLabel><text>Titel</text></navLabel><content src="Text/cover.xhtml"/></navPoint>
  <navPoint id="p2"><navLabel><text>Verhaftung &amp; mehr</text></navLabel><content src="Text/Kapitel%201.xhtml"/>
    <navPoint id="p3"><navLabel><text>Gespräch</text></navLabel><content src="Text/Kapitel%201.xhtml#s2"/></navPoint>
  </navPoint>
</navMap></ncx>`;

describe("an EPUB's package", () => {
  test("is found through META-INF/container.xml", () => {
    expect(epubRootfilePath(CONTAINER)).toBe("OEBPS/content.opf");
    expect(epubRootfilePath("<container/>")).toBeNull();
  });

  test("reads attributes, namespaced or not", () => {
    expect(
      tagAttributes(`<item id='a' epub:type="toc" href="x &amp; y"/>`),
    ).toEqual({
      id: "a",
      type: "toc",
      href: "x & y",
    });
  });

  test("resolves links against the file they are in", () => {
    expect(resolveEpubHref("OEBPS/content.opf", "Text/a%20b.xhtml#x")).toBe(
      "OEBPS/Text/a b.xhtml",
    );
    expect(resolveEpubHref("OEBPS/Text/a.xhtml", "../Images/c.jpg")).toBe(
      "OEBPS/Images/c.jpg",
    );
    expect(resolveEpubHref("OEBPS/Text/a.xhtml", "./b.xhtml")).toBe(
      "OEBPS/Text/b.xhtml",
    );
  });
});

describe("reading the package", () => {
  const files: Record<string, string> = {
    "OEBPS/content.opf": OPF,
    "OEBPS/nav.xhtml": NAV,
    "OEBPS/toc.ncx": NCX,
  };
  const sizes: Record<string, number> = {
    "OEBPS/Text/cover.xhtml": 200,
    "OEBPS/Text/Kapitel 1.xhtml": 8000,
  };
  const book = parseEpub(
    "OEBPS/content.opf",
    (path) => files[path] ?? null,
    (path) => sizes[path] ?? 0,
  );

  test("reads the title and the author", () => {
    expect(book.title).toBe("Der Prozess");
    expect(book.author).toBe("Franz Kafka");
  });

  // A non-linear item (a pop-up note) is reached by its link only.
  test("lists the chapters in reading order, sized, linear ones only", () => {
    expect(book.chapters).toEqual([
      { path: "OEBPS/Text/cover.xhtml", size: 200 },
      { path: "OEBPS/Text/Kapitel 1.xhtml", size: 8000 },
    ]);
  });

  test("takes the table of contents from the EPUB 3 navigation", () => {
    expect(book.toc).toEqual([
      { title: "Titel", chapter: 0, depth: 0 },
      { title: "Verhaftung", chapter: 1, depth: 0 },
      { title: "Gespräch", chapter: 1, depth: 1 },
    ]);
  });

  test("falls back on the NCX of an EPUB 2", () => {
    expect(parseNcxToc(NCX, "OEBPS/toc.ncx")).toEqual([
      { title: "Titel", path: "OEBPS/Text/cover.xhtml", depth: 0 },
      {
        title: "Verhaftung & mehr",
        path: "OEBPS/Text/Kapitel 1.xhtml",
        depth: 0,
      },
      { title: "Gespräch", path: "OEBPS/Text/Kapitel 1.xhtml", depth: 1 },
    ]);
  });

  test("reads the toc navigation, not the landmarks", () => {
    expect(parseNavToc(NAV, "OEBPS/nav.xhtml")[0].title).toBe("Titel");
  });

  test("refuses a package with no chapters", () => {
    expect(() =>
      parseEpub(
        "p.opf",
        () => "<package><manifest/><spine/></package>",
        () => 0,
      ),
    ).toThrow("EPUB has no chapters");
  });
});

describe("a chapter's viewport", () => {
  // Without one a phone's web view lays the page out 980 pixels wide.
  test("is added to the chapter's head", () => {
    const out = withReaderViewport(
      `<html><head><title>x</title></head><body/></html>`,
    );
    expect(out).toMatch(/<head><meta name="viewport"[^>]+\/><title>/);
  });

  test("gets a head of its own when the chapter has none", () => {
    expect(withReaderViewport("<html><body/></html>")).toMatch(
      /^<html><head><meta name="viewport"/,
    );
  });

  test("leaves a chapter's own viewport alone", () => {
    const own = `<html><head><meta name="viewport" content="width=600"/></head></html>`;
    expect(withReaderViewport(own)).toBe(own);
  });
});
