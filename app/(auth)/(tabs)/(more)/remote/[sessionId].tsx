import { useLocalSearchParams } from "expo-router";
import { RemoteControlPage } from "@/components/remote/RemoteControlPage";

export default function RemoteControlRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  return <RemoteControlPage sessionId={sessionId} />;
}
