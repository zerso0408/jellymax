import type { UserDto } from "@jellyfin/sdk/lib/generated-client/models";
import { render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { userAtom } from "@/utils/atoms/api";
import { HomeGreeting } from "./HomeGreeting";

const renderAt = (hour: number, name?: string) => {
  jest.setSystemTime(new Date(2026, 11, 16, hour, 30));
  const store = createStore();
  store.set(userAtom, (name ? { Name: name } : {}) as UserDto);
  return render(
    <JotaiProvider store={store}>
      <HomeGreeting />
    </JotaiProvider>,
  );
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("HomeGreeting", () => {
  test("greets the user by name for the time of day", async () => {
    await renderAt(19, "Max");
    expect(screen.getByTestId("home-greeting")).toHaveTextContent(
      "home.greeting.evening",
    );
  });

  test("greets without a name when the user has none", async () => {
    await renderAt(8);
    expect(screen.getByTestId("home-greeting")).toHaveTextContent(
      "home.greeting.morning_alone",
    );
  });
});
