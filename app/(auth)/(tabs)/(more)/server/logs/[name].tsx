import { useLocalSearchParams } from "expo-router";
import { ServerLogPage } from "@/components/server-admin/ServerLogPage";

export default function ServerLogRoute() {
  const { name } = useLocalSearchParams<{ name: string }>();
  return <ServerLogPage name={name} />;
}
