/*
 * Truncate a text longer than a certain length
 */
export const tc = (text: string | null | undefined, length = 20) => {
  if (!text) return "";
  return text.length > length ? `${text.substr(0, length)}...` : text;
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const decodeEntity = (entity: string, name: string) => {
  if (name.startsWith("#x") || name.startsWith("#X")) {
    const code = Number.parseInt(name.slice(2), 16);
    return Number.isNaN(code) ? entity : String.fromCodePoint(code);
  }
  if (name.startsWith("#")) {
    const code = Number.parseInt(name.slice(1), 10);
    return Number.isNaN(code) ? entity : String.fromCodePoint(code);
  }
  return ENTITIES[name.toLowerCase()] ?? entity;
};

/**
 * The readable text of an overview. Metadata providers write some, a person's
 * biography most often, in HTML, which a Text shows tag for tag (upstream
 * #1306): paragraphs and line breaks become new lines, other tags go, and the
 * entities are decoded. Plain text comes back as it is.
 */
export const plainText = (text: string | null | undefined) => {
  if (!text) return "";
  if (!/<\/?[a-z][^>]*>|&#?\w+;/i.test(text)) return text;
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*/gi, "\n\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, decodeEntity)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};
