import { useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { StudioPage } from "@/components/studios/StudioPage";
import { TVStudioPage } from "@/components/studios/TVStudioPage";

/** A genre's movies and series from every library, opened from the search page. */
export default function GenreRoute() {
  const { genreId } = useLocalSearchParams() as { genreId: string };
  if (Platform.isTV) return <TVStudioPage studioId={genreId} by='genre' />;
  return <StudioPage studioId={genreId} by='genre' />;
}
