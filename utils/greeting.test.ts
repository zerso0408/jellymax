import { dayPart } from "./greeting";

describe("dayPart", () => {
  test.each([
    [5, "morning"],
    [11, "morning"],
    [12, "afternoon"],
    [17, "afternoon"],
    [18, "evening"],
    [22, "evening"],
    [23, "night"],
    [0, "night"],
    [4, "night"],
  ])("hour %i is %s", (hour, part) => {
    expect(dayPart(hour)).toBe(part);
  });
});
