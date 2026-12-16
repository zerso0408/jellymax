import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Profile } from "@/utils/profiles";
import { getStartProfileChoice } from "@/utils/startProfile";
import { StartProfileSettings } from "./StartProfileSettings";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) =>
      values?.name ? `${key}: ${values.name}` : key,
  }),
}));

const SERVER = "http://start.test";
const profile = (userId: string, saved = true): Profile => ({
  userId,
  name: userId,
  security: "none",
  current: false,
  saved,
});

describe("StartProfileSettings", () => {
  it("offers the picker, the last profile and each saved one", async () => {
    await render(
      <StartProfileSettings
        serverUrl={SERVER}
        profiles={[profile("Max"), profile("Gast", false)]}
      />,
    );

    expect(screen.getByText("profiles.start_ask")).toBeTruthy();
    expect(screen.getByText("profiles.start_last")).toBeTruthy();
    expect(screen.getByText("profiles.start_always: Max")).toBeTruthy();
    // Not saved, it could not be opened at the next launch.
    expect(screen.queryByText("profiles.start_always: Gast")).toBeNull();
  });

  it("keeps the profile picked to always start with", async () => {
    await render(
      <StartProfileSettings serverUrl={SERVER} profiles={[profile("Max")]} />,
    );

    await fireEvent.press(screen.getByText("profiles.start_always: Max"));

    expect(getStartProfileChoice(SERVER)).toEqual({
      mode: "profile",
      userId: "Max",
    });
    expect(screen.getAllByLabelText("profiles.start_selected")).toHaveLength(1);
  });
});
