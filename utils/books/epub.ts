/**
 * Reads an EPUB's structure: where its package file is, the chapters in
 * reading order (the spine) and the table of contents. Hermes has no
 * DOMParser, and EPUB package files are small, regular XML, so plain
 * pattern matching reads them; the chapters themselves are rendered by the
 * web view, never parsed here.
 */

export interface EpubChapter {
  /** The chapter's path inside the archive. */
  path: string;
  /** Its size in bytes, which weighs it in the share read. */
  size: number;
}

export interface EpubTocEntry {
  title: string;
  /** The spine index the entry opens. */
  chapter: number;
  depth: number;
}

export interface EpubStructure {
  title: string | null;
  author: string | null;
  chapters: EpubChapter[];
  toc: EpubTocEntry[];
}

const decodeEntities = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&amp;/g, "&");

const stripTags = (text: string) =>
  decodeEntities(text.replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();

/** The attributes of one tag, names lower case without their namespace. */
export const tagAttributes = (tag: string): Record<string, string> => {
  const attributes: Record<string, string> = {};
  const pattern = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (const match of tag.matchAll(pattern)) {
    const name = match[1].toLowerCase().split(":").pop() ?? match[1];
    attributes[name] = decodeEntities(match[3] ?? match[4] ?? "");
  }
  return attributes;
};

const tags = (xml: string, name: string): string[] =>
  Array.from(
    xml.matchAll(new RegExp(`<(?:[\\w-]+:)?${name}\\b[^>]*>`, "gi")),
    (match) => match[0],
  );

/** The package file's path, from META-INF/container.xml. */
export const epubRootfilePath = (containerXml: string): string | null => {
  for (const tag of tags(containerXml, "rootfile")) {
    const attributes = tagAttributes(tag);
    if (
      attributes["full-path"] &&
      (!attributes["media-type"] ||
        attributes["media-type"] === "application/oebps-package+xml")
    ) {
      return attributes["full-path"];
    }
  }
  return null;
};

/** The folder a path inside the archive is in, with its trailing slash. */
const dirname = (path: string) => {
  const slash = path.lastIndexOf("/");
  return slash >= 0 ? path.slice(0, slash + 1) : "";
};

/**
 * A link's target as a path inside the archive: resolved against the file
 * it is in, `..` and `.` folded, its fragment and query dropped.
 */
export const resolveEpubHref = (base: string, href: string): string => {
  let target = href.split("#")[0].split("?")[0];
  try {
    target = decodeURIComponent(target);
  } catch {
    // A malformed escape is kept as written.
  }
  const parts = (
    target.startsWith("/") ? target.slice(1) : dirname(base) + target
  ).split("/");
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === "" || part === ".") continue;
    if (part === "..") resolved.pop();
    else resolved.push(part);
  }
  return resolved.join("/");
};

const firstText = (xml: string, name: string): string | null => {
  const match = xml.match(
    new RegExp(
      `<(?:[\\w-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`,
      "i",
    ),
  );
  const text = match ? stripTags(match[1]) : "";
  return text || null;
};

interface ManifestItem {
  id: string;
  path: string;
  mediaType: string;
  properties: string;
}

const readManifest = (opf: string, opfPath: string) => {
  const manifest = new Map<string, ManifestItem>();
  for (const tag of tags(opf, "item")) {
    const attributes = tagAttributes(tag);
    if (!attributes.id || !attributes.href) continue;
    manifest.set(attributes.id, {
      id: attributes.id,
      path: resolveEpubHref(opfPath, attributes.href),
      mediaType: attributes["media-type"] ?? "",
      properties: attributes.properties ?? "",
    });
  }
  return manifest;
};

/** The table of contents of an EPUB 3 navigation document. */
export const parseNavToc = (navXhtml: string, navPath: string) => {
  const navs = Array.from(
    navXhtml.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav>/gi),
  );
  const toc =
    navs.find((match) => /type\s*=\s*["']toc["']/i.test(match[1])) ?? navs[0];
  if (!toc) return [];
  const entries: { title: string; path: string; depth: number }[] = [];
  let depth = -1;
  const pattern = /<(\/?)(ol|a)\b([^>]*)>([\s\S]*?)(?=<)/gi;
  // Walks the list's tags in order: an <ol> one level deeper, an <a> an entry.
  for (const match of toc[2].matchAll(pattern)) {
    const [, closing, tag, attributes] = match;
    if (tag.toLowerCase() === "ol") {
      depth += closing ? -1 : 1;
      continue;
    }
    if (closing) continue;
    const href = tagAttributes(`<a ${attributes}>`).href;
    if (!href) continue;
    const end = toc[2].indexOf("</a>", match.index ?? 0);
    const title = stripTags(toc[2].slice(match.index ?? 0, end));
    if (title) {
      entries.push({
        title,
        path: resolveEpubHref(navPath, href),
        depth: Math.max(depth, 0),
      });
    }
  }
  return entries;
};

/** The table of contents of an EPUB 2 NCX file. */
export const parseNcxToc = (ncx: string, ncxPath: string) => {
  const entries: { title: string; path: string; depth: number }[] = [];
  let depth = -1;
  const pattern =
    /<(\/?)navPoint\b[^>]*>|<content\b[^>]*>|<text>([\s\S]*?)<\/text>/gi;
  let pendingTitle: string | null = null;
  for (const match of ncx.matchAll(pattern)) {
    const [whole, closing, text] = match;
    if (/^<\/?navPoint/i.test(whole)) {
      depth += closing ? -1 : 1;
      continue;
    }
    if (text !== undefined) {
      pendingTitle = stripTags(text);
      continue;
    }
    const src = tagAttributes(whole).src;
    if (src && pendingTitle) {
      entries.push({
        title: pendingTitle,
        path: resolveEpubHref(ncxPath, src),
        depth: Math.max(depth, 0),
      });
    }
    pendingTitle = null;
  }
  return entries;
};

/**
 * Reads the package file. `readText` reads a file of the archive by path,
 * `sizeOf` tells its uncompressed size.
 */
export const parseEpub = (
  opfPath: string,
  readText: (path: string) => string | null,
  sizeOf: (path: string) => number,
): EpubStructure => {
  const opf = readText(opfPath);
  if (!opf) throw new Error("EPUB package file missing");
  const manifest = readManifest(opf, opfPath);

  const chapters: EpubChapter[] = [];
  for (const tag of tags(opf, "itemref")) {
    const attributes = tagAttributes(tag);
    const item = manifest.get(attributes.idref ?? "");
    if (!item) continue;
    // Non-linear items (a pop-up footnote page) are reached by link only.
    if (attributes.linear === "no") continue;
    chapters.push({ path: item.path, size: Math.max(sizeOf(item.path), 1) });
  }
  if (chapters.length === 0) throw new Error("EPUB has no chapters");

  const chapterIndex = new Map(chapters.map((c, index) => [c.path, index]));
  const items = [...manifest.values()];
  const nav = items.find((item) =>
    item.properties.split(/\s+/).includes("nav"),
  );
  const ncx = items.find(
    (item) => item.mediaType === "application/x-dtbncx+xml",
  );
  let raw: { title: string; path: string; depth: number }[] = [];
  if (nav) {
    const text = readText(nav.path);
    if (text) raw = parseNavToc(text, nav.path);
  }
  if (raw.length === 0 && ncx) {
    const text = readText(ncx.path);
    if (text) raw = parseNcxToc(text, ncx.path);
  }
  const toc = raw.flatMap((entry) => {
    const chapter = chapterIndex.get(entry.path);
    return chapter === undefined
      ? []
      : [{ title: entry.title, chapter, depth: entry.depth }];
  });

  return {
    title: firstText(opf, "title"),
    author: firstText(opf, "creator"),
    chapters,
    toc,
  };
};
