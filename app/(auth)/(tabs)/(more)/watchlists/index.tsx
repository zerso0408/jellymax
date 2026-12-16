import { Platform } from "react-native";
import { SeerrWatchlistPage } from "@/components/watchlists/SeerrWatchlistPage";
import { TVSeerrWatchlistPage } from "@/components/watchlists/TVSeerrWatchlistPage";

// The watchlist is the user's Seerr watchlist; Streamystats' named lists
// (components/watchlists/StreamystatsWatchlistsPage.tsx) are no longer shown.
export default function WatchlistsScreen() {
  if (Platform.isTV) return <TVSeerrWatchlistPage />;
  return <SeerrWatchlistPage />;
}
