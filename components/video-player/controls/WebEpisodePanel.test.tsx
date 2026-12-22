import { fireEvent, render, screen } from "@testing-library/react-native";
import { WebEpisodePanel } from "./WebEpisodePanel";

const mockEpisodes = [
  { Id: "ep1", Name: "One", IndexNumber: 1 },
  { Id: "ep2", Name: "Two", IndexNumber: 2, Overview: "What happens" },
];
let mockSeasons: { Id: string; IndexNumber: number }[] = [];
jest.mock("./hooks/usePlayerEpisodes", () => ({
  usePlayerEpisodes: () => ({
    api: null,
    seasons: mockSeasons,
    episodes: mockEpisodes,
    episodesLoading: false,
    seasonIndexState: {},
    selectSeason: jest.fn(),
  }),
}));
jest.mock("@/components/Loader", () => ({ Loader: () => null }));
jest.mock("@/components/cards/CardData", () => ({ buildItemCards: () => [] }));
jest.mock("@/components/common/ServerImage", () => ({ Image: () => null }));
jest.mock("@/components/series/SeasonDropdown", () => {
  const { View } = jest.requireActual("react-native");
  return { SeasonDropdown: () => <View testID='seasons' /> };
});

const open = async () => {
  const onClose = jest.fn();
  const onPick = jest.fn();
  await render(
    <WebEpisodePanel item={{ Id: "ep1" }} onClose={onClose} onPick={onPick} />,
  );
  return { onClose, onPick };
};

test("plays the episode picked and closes", async () => {
  const { onClose, onPick } = await open();
  await fireEvent.press(screen.getByLabelText("2. Two"));
  expect(onPick).toHaveBeenCalledWith(mockEpisodes[1]);
  expect(onClose).toHaveBeenCalled();
});

// Picking it again would start the running episode over.
test("the one playing is marked and only closes the panel", async () => {
  const { onClose, onPick } = await open();
  const current = screen.getByLabelText("1. One");
  expect(current).toBeSelected();
  await fireEvent.press(current);
  expect(onPick).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
});

test("offers the seasons only where there is more than one", async () => {
  mockSeasons = [{ Id: "s1", IndexNumber: 1 }];
  await open();
  expect(screen.queryByTestId("seasons")).toBeNull();

  mockSeasons = [...mockSeasons, { Id: "s2", IndexNumber: 2 }];
  await open();
  expect(screen.getByTestId("seasons")).toBeTruthy();
});
