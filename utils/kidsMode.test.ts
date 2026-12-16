import { isKidsProfile } from "./kidsMode";

describe("isKidsProfile", () => {
  it("is a user with a maximum parental rating", () => {
    expect(isKidsProfile({ Policy: { MaxParentalRating: 6 } as never })).toBe(
      true,
    );
  });

  it("counts a rating of 0, the strictest one", () => {
    expect(isKidsProfile({ Policy: { MaxParentalRating: 0 } as never })).toBe(
      true,
    );
  });

  it("is not a user without one", () => {
    expect(
      isKidsProfile({ Policy: { MaxParentalRating: null } as never }),
    ).toBe(false);
    expect(isKidsProfile({ Policy: {} as never })).toBe(false);
  });

  it("is never an administrator, whatever their rating", () => {
    expect(
      isKidsProfile({
        Policy: { MaxParentalRating: 6, IsAdministrator: true } as never,
      }),
    ).toBe(false);
  });

  it("is not anyone while no user is known", () => {
    expect(isKidsProfile(null)).toBe(false);
    expect(isKidsProfile({})).toBe(false);
  });
});
