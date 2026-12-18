import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { ItemMetadataPage } from "@/components/server-admin/ItemMetadataPage";

// Spec: components/server-admin/ItemMetadataPage.test.tsx.
export default function ItemMetadataRoute() {
  const { t } = useTranslation();
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  return (
    <>
      <Stack.Screen options={{ title: t("server_admin.metadata") }} />
      <ItemMetadataPage itemId={itemId} />
    </>
  );
}
