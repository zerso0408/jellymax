import en from "@/translations/en.json";
import { SETTINGS_CATEGORIES } from "./SettingsSearch";

const has = (key: string) =>
  typeof key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      en,
    ) === "string";

describe("SETTINGS_CATEGORIES", () => {
  // A renamed key would leave the search matching its raw name.
  test.each(
    SETTINGS_CATEGORIES.flatMap((category) => [
      category.titleKey,
      ...category.settingKeys,
    ]),
  )("%s is a translated text", (key) => {
    expect(has(key)).toBe(true);
  });

  test("the home screen comes first", () => {
    expect(SETTINGS_CATEGORIES[0].id).toBe("home-screen");
  });
});
