import type { SettingsCategory } from "@/constants/SettingsSearch";
import { searchSettings } from "./settingsSearch";

const category = (
  id: string,
  titleKey: string,
  settingKeys: string[],
): SettingsCategory => ({
  id,
  group: "general",
  route: `/${id}`,
  titleKey,
  icon: "home",
  color: "#000",
  settingKeys,
});

const texts: Record<string, string> = {
  audio: "Audio & Untertitel",
  font: "Untertitel-Schriftart",
  player: "Wiedergabe",
  rewind: "Zurückspulen",
};
const translate = (key: string) => texts[key] ?? key;

const categories = [
  category("player", "player", ["rewind"]),
  category("audio", "audio", ["font"]),
];

describe("searchSettings", () => {
  test("a category by name comes before the settings in it", () => {
    expect(
      searchSettings("untertitel", categories, translate, 10).map(
        (hit) => hit.titleKey,
      ),
    ).toEqual(["audio", "font"]);
  });

  test("ignores case and accents and needs every word", () => {
    expect(
      searchSettings("ZURUCK", categories, translate, 10).map(
        (hit) => hit.category.id,
      ),
    ).toEqual(["player"]);
    expect(searchSettings("zurück audio", categories, translate, 10)).toEqual(
      [],
    );
  });

  test("nothing for an empty query, and no more than the limit", () => {
    expect(searchSettings("  ", categories, translate, 10)).toEqual([]);
    expect(searchSettings("t", categories, translate, 1)).toHaveLength(1);
  });
});
