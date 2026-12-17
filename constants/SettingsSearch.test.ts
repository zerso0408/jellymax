import en from "@/translations/en.json";
import { SETTINGS_CATEGORIES, SETTINGS_GROUPS } from "./SettingsSearch";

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

  // The list draws the groups in this order and each category under its own,
  // so the array runs group by group.
  test("runs group by group", () => {
    const order = SETTINGS_GROUPS.map((group) => group.id);
    const groups = SETTINGS_CATEGORIES.map((c) => order.indexOf(c.group));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
    expect(groups).not.toContain(-1);
  });

  test.each(SETTINGS_GROUPS.map((group) => group.titleKey))(
    "group title %s is a translated text",
    (key) => expect(has(key)).toBe(true),
  );

  test("the home screen comes first", () => {
    expect(SETTINGS_CATEGORIES[0].id).toBe("home-screen");
  });
});
