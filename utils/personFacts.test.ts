import { personFacts, yearsBetween } from "./personFacts";

const NOW = new Date("2026-12-16T12:00:00Z");

describe("yearsBetween", () => {
  test("counts a year only once its day has come", () => {
    const born = new Date("1981-06-13T00:00:00Z");
    expect(yearsBetween(born, new Date("2026-06-12T00:00:00Z"))).toBe(44);
    expect(yearsBetween(born, new Date("2026-06-13T00:00:00Z"))).toBe(45);
  });
});

describe("personFacts", () => {
  test("a living person: born, today's age and the birthplace", () => {
    expect(
      personFacts(
        {
          PremiereDate: "1981-06-13T00:00:00.0000000Z",
          ProductionLocations: ["Boston, Massachusetts, USA"],
        },
        NOW,
      ),
    ).toEqual({
      born: new Date("1981-06-13T00:00:00Z"),
      died: undefined,
      age: 45,
      birthplace: "Boston, Massachusetts, USA",
    });
  });

  // The age a person reached, not the one they would have now.
  test("a person who died: the age at the death", () => {
    const facts = personFacts(
      {
        PremiereDate: "1930-08-25T00:00:00.0000000Z",
        EndDate: "2020-10-31T00:00:00.0000000Z",
      },
      NOW,
    );
    expect(facts.died).toEqual(new Date("2020-10-31T00:00:00Z"));
    expect(facts.age).toBe(90);
  });

  test("nothing Jellyfin has no metadata for", () => {
    expect(personFacts({ ProductionLocations: [] }, NOW)).toEqual({
      born: undefined,
      died: undefined,
      age: undefined,
      birthplace: undefined,
    });
  });

  test("an unreadable date is left out", () => {
    expect(personFacts({ PremiereDate: "not a date" }, NOW).born).toBe(
      undefined,
    );
  });
});
