import { useLocalSearchParams } from "expo-router";
import { ServerUserPage } from "@/components/server-admin/ServerUserPage";

// Spec: components/server-admin/ServerUserPage.test.tsx.
export default function ServerUserRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <ServerUserPage userId={userId} />;
}
