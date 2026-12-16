import { render, screen } from "@testing-library/react-native";
import { PersonFacts } from "./PersonFacts";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "en-US" },
    t: (key: string, options?: { date: string; age: number }) =>
      options ? `${options.date} (age ${options.age})` : key,
  }),
}));

describe("PersonFacts", () => {
  beforeAll(() => {
    jest.useFakeTimers({ now: new Date("2026-12-16T12:00:00Z") });
  });
  afterAll(() => jest.useRealTimers());

  test("the birth with the age, and the birthplace", async () => {
    await render(
      <PersonFacts
        person={{
          PremiereDate: "1981-06-13T00:00:00.0000000Z",
          ProductionLocations: ["Boston, Massachusetts, USA"],
        }}
      />,
    );
    expect(screen.getByText("person.born")).toBeTruthy();
    expect(screen.getByText("June 13, 1981 (age 45)")).toBeTruthy();
    expect(screen.getByText("Boston, Massachusetts, USA")).toBeTruthy();
    expect(screen.queryByText("person.died")).toBeNull();
  });

  // The age moves to the death, the birth stands alone.
  test("a person who died carries the age on the death", async () => {
    await render(
      <PersonFacts
        person={{
          PremiereDate: "1930-08-25T00:00:00.0000000Z",
          EndDate: "2020-10-31T00:00:00.0000000Z",
        }}
      />,
    );
    expect(screen.getByText("August 25, 1930")).toBeTruthy();
    expect(screen.getByText("October 31, 2020 (age 90)")).toBeTruthy();
  });

  test("draws nothing without any facts", async () => {
    await render(<PersonFacts person={{}} />);
    expect(screen.toJSON()).toBeNull();
  });
});
