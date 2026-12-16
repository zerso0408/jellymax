import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { TVSeasonPage } from "@/components/series/TVSeasonPage";
import useRouter from "@/hooks/useAppRouter";
import { useItemQuery } from "@/hooks/useItemQuery";

// A season's own page, a TV screen: the season covers of a TV series page
// open it. The phone shows a season on its series page, so a link that lands
// here there goes on to it.
export default function SeasonRoute() {
  const { seasonId } = useLocalSearchParams() as { seasonId: string };
  const router = useRouter();
  const { data: season } = useItemQuery(seasonId, false, [
    "Overview",
    "ChildCount",
    "PrimaryImageAspectRatio",
  ]);

  useEffect(() => {
    if (Platform.isTV || !season) return;
    router.replace(getItemNavigation(season, "(home)") as any);
  }, [router, season]);

  if (!Platform.isTV || !season) {
    return <View style={{ flex: 1, backgroundColor: "#000000" }} />;
  }
  return <TVSeasonPage season={season} />;
}
