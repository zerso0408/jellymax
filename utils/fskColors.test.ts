import { FSKColors } from "@/constants/Colors";
import { fskColors } from "./fskColors";

describe("fskColors", () => {
  it.each([
    ["FSK-0", "0"],
    ["FSK 6", "6"],
    ["fsk-12", "12"],
    ["DE-16", "16"],
    ["FSK-18", "18"],
  ] as const)("colours %s as the FSK %s label", (rating, age) => {
    expect(fskColors(rating)).toEqual(FSKColors[age]);
  });

  it.each([["PG-13"], ["TV-MA"], ["FSK-14"], [""], [null], [undefined]])(
    "leaves %p uncoloured",
    (rating) => {
      expect(fskColors(rating)).toBeNull();
    },
  );
});
