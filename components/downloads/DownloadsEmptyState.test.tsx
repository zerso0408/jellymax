import "@/augmentations/number";
import { render, screen } from "@testing-library/react-native";
import { DownloadedMusicSummary } from "./DownloadedMusicSummary";
import { DownloadsEmptyState } from "./DownloadsEmptyState";

describe("DownloadsEmptyState", () => {
  test("says nothing is downloaded and where downloads start", async () => {
    await render(<DownloadsEmptyState />);
    expect(screen.getByText("home.downloads.empty.title")).toBeTruthy();
    expect(screen.getByText("home.downloads.empty.hint")).toBeTruthy();
  });
});

describe("DownloadedMusicSummary", () => {
  test("names the downloaded songs", async () => {
    await render(<DownloadedMusicSummary count={3} size={3_000_000} />);
    expect(screen.getByTestId("downloaded-music")).toBeTruthy();
    expect(screen.getByText("home.downloads.music")).toBeTruthy();
  });

  test("nothing without songs", async () => {
    await render(<DownloadedMusicSummary count={0} size={0} />);
    expect(screen.queryByTestId("downloaded-music")).toBeNull();
  });
});
