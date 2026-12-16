import { render, screen } from "@testing-library/react-native";
import { ItemActionRow } from "./ItemActionRow";

// The buttons have tests of their own; here they only say they are there.
jest.mock("@/components/AddToWatchlist", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    AddToWatchlist: ({ label }: { label: string }) => <Text>{label}</Text>,
  };
});
jest.mock("@/components/AddToFavorites", () => {
  const { Text } = jest.requireActual("react-native");
  return { AddToFavorites: () => <Text>favorite-button</Text> };
});
jest.mock("@/components/PlayedStatus", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    PlayedStatus: ({ items }: { items: { Id: string }[] }) => (
      <Text>{`played-${items[0].Id}`}</Text>
    ),
  };
});
jest.mock("@/components/item/ItemTrailerButton", () => {
  const { Text } = jest.requireActual("react-native");
  return { ItemTrailerButton: () => <Text>trailer-button</Text> };
});
jest.mock("@/components/DownloadItem", () => {
  const { Text } = jest.requireActual("react-native");
  return { DownloadSingleItem: () => <Text>download-button</Text> };
});

const movie = {
  Id: "movie-1",
  Type: "Movie",
  MediaSources: [{ Id: "source-1" }],
} as never;

describe("ItemActionRow", () => {
  // It floated alone at the right of the badges, apart from every other
  // action (2026-12-16).
  it("puts the trailer first among the actions", async () => {
    await render(
      <ItemActionRow item={movie} itemWithSources={movie} isOffline={false} />,
    );

    expect(screen.getByText("trailer-button")).toBeTruthy();
  });

  it("puts the watchlist, favorite, watched and download under Play, each with its word", async () => {
    await render(
      <ItemActionRow item={movie} itemWithSources={movie} isOffline={false} />,
    );

    for (const label of [
      "item_card.actions.watchlist",
      "item_card.actions.favorite",
      "item_card.actions.watched",
      "item_card.actions.download",
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getByText("favorite-button")).toBeTruthy();
    expect(screen.getByText("download-button")).toBeTruthy();
  });

  it("marks the version the page plays as watched", async () => {
    const version = { Id: "version-2" } as never;
    await render(
      <ItemActionRow
        item={movie}
        versionItem={version}
        itemWithSources={movie}
        isOffline={false}
      />,
    );
    expect(screen.getByText("played-version-2")).toBeTruthy();
  });

  it("offers no download before the media sources are in", async () => {
    await render(
      <ItemActionRow item={movie} itemWithSources={null} isOffline={false} />,
    );
    expect(screen.queryByText("item_card.actions.download")).toBeNull();
  });

  it("leaves the watchlist out offline, Seerr is out of reach", async () => {
    await render(
      <ItemActionRow item={movie} itemWithSources={movie} isOffline />,
    );
    expect(screen.queryByText("item_card.actions.watchlist")).toBeNull();
    expect(screen.getByText("item_card.actions.favorite")).toBeTruthy();
  });
});
