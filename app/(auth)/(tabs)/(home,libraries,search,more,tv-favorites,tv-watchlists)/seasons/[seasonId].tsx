import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { SeasonPageWide } from "@/components/series/SeasonPageWide";
import { TVSeasonPage } from "@/components/series/TVSeasonPage";
import useRouter from "@/hooks/useAppRouter";
import { useItemQuery } from "@/hooks/useItemQuery";
import { useLargeWindow } from "@/hooks/useLargeWindow";

// A season's own page, on TV and in a large window (iPad, Mac): the season
// covers of a series page open it. The phone shows a season on its series
// page, so a link that lands here there goes on to it.
export default function SeasonRoute() {
  const { seasonId } = useLocalSearchParams() as { seasonId: string };
  const router = useRouter();
  const { isLarge } = useLargeWindow();
  const hasPage = Platform.isTV || isLarge;
  const { data: season } = useItemQuery(seasonId, false, [
    "Overview",
    "ChildCount",
    "PrimaryImageAspectRatio",
  ]);

  useEffect(() => {
    if (hasPage || !season) return;
    router.replace(getItemNavigation(season, "(home)") as any);
  }, [hasPage, router, season]);

  if (!hasPage || !season) {
    return <View style={{ flex: 1, backgroundColor: "#000000" }} />;
  }
  if (!Platform.isTV) return <SeasonPageWide season={season} />;
  return <TVSeasonPage season={season} />;
}
