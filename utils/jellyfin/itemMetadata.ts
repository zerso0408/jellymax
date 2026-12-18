import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";

/** The metadata form: every field as the user types it. */
export interface MetadataForm {
  name: string;
  originalTitle: string;
  sortName: string;
  year: string;
  officialRating: string;
  communityRating: string;
  genres: string;
  tags: string;
  overview: string;
  locked: boolean;
}

export const metadataForm = (item: BaseItemDto): MetadataForm => ({
  name: item.Name ?? "",
  originalTitle: item.OriginalTitle ?? "",
  sortName: item.ForcedSortName ?? "",
  year: item.ProductionYear?.toString() ?? "",
  officialRating: item.OfficialRating ?? "",
  communityRating: item.CommunityRating?.toString() ?? "",
  genres: (item.Genres ?? []).join(", "),
  tags: (item.Tags ?? []).join(", "),
  overview: item.Overview ?? "",
  locked: !!item.LockData,
});

const list = (text: string): string[] =>
  text
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

/** A German keyboard's number pad types a comma. */
const decimal = (text: string): number => Number(text.trim().replace(",", "."));

export const isValidYear = (text: string): boolean =>
  !text.trim() || /^\d{4}$/.test(text.trim());

export const isValidRating = (text: string): boolean => {
  if (!text.trim()) return true;
  const rating = decimal(text);
  return rating >= 0 && rating <= 10;
};

const orNull = (text: string): string | null => text.trim() || null;

const FIELDS: {
  [Key in keyof MetadataForm]: (value: MetadataForm[Key]) => BaseItemDto;
} = {
  name: (value) => ({ Name: value.trim() }),
  originalTitle: (value) => ({ OriginalTitle: orNull(value) }),
  sortName: (value) => ({ ForcedSortName: orNull(value) }),
  year: (value) => ({ ProductionYear: value.trim() ? Number(value) : null }),
  officialRating: (value) => ({ OfficialRating: orNull(value) }),
  communityRating: (value) => ({
    CommunityRating: value.trim() ? decimal(value) : null,
  }),
  genres: (value) => ({ Genres: list(value) }),
  tags: (value) => ({ Tags: list(value) }),
  overview: (value) => ({ Overview: orNull(value) }),
  locked: (value) => ({ LockData: value }),
};

/** What the user changed, as the server names it. */
export const metadataChanges = (
  before: MetadataForm,
  after: MetadataForm,
): BaseItemDto => {
  const changes: BaseItemDto = {};
  const add = <Key extends keyof MetadataForm>(key: Key) => {
    if (before[key] !== after[key])
      Object.assign(changes, FIELDS[key](after[key]));
  };
  for (const key of Object.keys(FIELDS) as (keyof MetadataForm)[]) add(key);
  return changes;
};

/**
 * The body of an item update. The server writes nearly every field it is
 * sent and clears the ones that are missing, so the whole item goes back with
 * the changes on top. The people are the exception: it leaves them alone when
 * there are none in the body, and would write them again without their ids.
 */
export const metadataUpdate = (
  current: BaseItemDto,
  changes: BaseItemDto,
): BaseItemDto => {
  // Missing, it would unlock the item and everything in it.
  if (typeof current.LockData !== "boolean")
    throw new Error("The server sent the item without its settings");
  const { People: _people, ...item } = current;
  return { ...item, ...changes };
};
