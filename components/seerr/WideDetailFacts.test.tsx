import { render, screen } from "@testing-library/react-native";
import type { MovieDetails } from "@/utils/seerr/types";
import { WideDetailFacts } from "./WideDetailFacts";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "de" },
  }),
}));
jest.mock("@/hooks/useSeerr", () => ({
  useSeerr: () => ({ seerrRegion: "DE", seerrLocale: "en" }),
}));

const film = {
  status: "Released",
  keywords: [],
  originalLanguage: "en",
  spokenLanguages: [{ iso_639_1: "en", name: "English" }],
  productionCountries: [{ iso_3166_1: "US", name: "United States" }],
  productionCompanies: [{ name: "Marvel" }, { name: "AGBO" }],
  revenue: 0,
  budget: 400_000_000,
  releases: {
    results: [
      {
        iso_3166_1: "DE",
        release_dates: [{ type: 3, release_date: "2026-12-16" }],
      },
    ],
  },
} as unknown as MovieDetails;

test("writes the facts in the app's language and leaves out what is unknown", async () => {
  await render(<WideDetailFacts details={film} />);
  expect(screen.getByText("16. Dezember 2026")).toBeTruthy();
  expect(screen.getByText("Englisch")).toBeTruthy();
  expect(screen.getByText("Vereinigte Staaten")).toBeTruthy();
  expect(screen.getByText("Marvel, AGBO")).toBeTruthy();
  expect(screen.getByText(/^400\.000\.000/)).toBeTruthy();
  expect(screen.queryByText("seerr.revenue")).toBeNull();
});
