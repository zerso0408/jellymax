import { useLocalSearchParams } from "expo-router";
import { Platform, View } from "react-native";
import { SeasonPageWide } from "@/components/series/SeasonPageWide";
import { TVSeasonPage } from "@/components/series/TVSeasonPage";
import { useItemQuery } from "@/hooks/useItemQuery";

// A season's own page: the season covers of a series page open it, on TV, in
// a large window and on a phone.
export default function SeasonRoute() {
  const { seasonId } = useLocalSearchParams() as { seasonId: string };
  const { data: season } = useItemQuery(seasonId, false, [
    "Overview",
    "ChildCount",
    "PrimaryImageAspectRatio",
  ]);

  if (!season) {
    return <View style={{ flex: 1, backgroundColor: "#000000" }} />;
  }
  if (!Platform.isTV) return <SeasonPageWide season={season} />;
  return <TVSeasonPage season={season} />;
}
