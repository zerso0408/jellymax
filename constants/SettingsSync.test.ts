import { defaultValues, type Settings } from "@/utils/atoms/settings";
import {
  DEVICE_SETTING_KEYS,
  ELSEWHERE_SETTING_KEYS,
  SECRET_SETTING_KEYS,
  SYNCED_SETTING_KEYS,
} from "./SettingsSync";

const sides = {
  synced: SYNCED_SETTING_KEYS,
  device: DEVICE_SETTING_KEYS,
  secret: SECRET_SETTING_KEYS,
  elsewhere: ELSEWHERE_SETTING_KEYS,
};

type Assigned = (typeof sides)[keyof typeof sides][number];
// A setting added to `Settings` without a side fails the typecheck here.
const everySettingHasASide: Exclude<keyof Settings, Assigned> extends never
  ? true
  : Exclude<keyof Settings, Assigned> = true;

describe("settings sync sides", () => {
  it("has every setting on a side", () => {
    expect(everySettingHasASide).toBe(true);
    const assigned = new Set<string>(Object.values(sides).flat());
    const missing = Object.keys(defaultValues).filter(
      (key) => !assigned.has(key),
    );
    expect(missing).toEqual([]);
  });

  it("puts no setting on two sides", () => {
    const all = Object.values(sides).flat();
    const twice = all.filter((key, index) => all.indexOf(key) !== index);
    expect(twice).toEqual([]);
  });

  it("never syncs a secret", () => {
    const synced = new Set<string>(SYNCED_SETTING_KEYS);
    expect(SECRET_SETTING_KEYS.filter((key) => synced.has(key))).toEqual([]);
    expect(SYNCED_SETTING_KEYS.filter((key) => /apikey/i.test(key))).toEqual(
      [],
    );
  });
});
