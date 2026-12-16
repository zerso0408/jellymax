import type { SettingsCategory } from "@/constants/SettingsSearch";

export type SettingsSearchHit = {
  /** The category, or one of its settings, that matched. */
  titleKey: string;
  category: SettingsCategory;
};

// Case and accents aside: "Untertitel" finds "untertitel", "Zuruck" finds "Zurück".
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();

/**
 * The categories and settings whose translated title holds every word of the query. A
 * category that matches by name comes before the settings in it.
 */
export const searchSettings = (
  query: string,
  categories: readonly SettingsCategory[],
  translate: (key: string) => string,
  limit: number,
): SettingsSearchHit[] => {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const matches = (key: string) => {
    const title = fold(translate(key));
    return words.every((word) => title.includes(word));
  };

  const hits: SettingsSearchHit[] = [];
  for (const category of categories) {
    if (matches(category.titleKey))
      hits.push({ titleKey: category.titleKey, category });
  }
  for (const category of categories) {
    for (const key of category.settingKeys) {
      if (matches(key)) hits.push({ titleKey: key, category });
    }
  }
  return hits.slice(0, limit);
};
