import { useIsFocused, useLocalSearchParams } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useEffect } from "react";
import { Platform } from "react-native";
import { TVLibrarySheet } from "@/components/library/TVLibrarySheet";
import useRouter from "@/hooks/useAppRouter";
import { tvLibrarySheetAtom } from "@/utils/atoms/tvLibrarySheet";
import { tvLibrarySheetPlacement } from "@/utils/library/librarySheet";
import { store } from "@/utils/store";

/**
 * On Apple TV a group opens as this route once more, on top of itself: the
 * system closes a presented screen on Back by itself and JavaScript never
 * hears of the press, so the sheet could not step out of a group. On Android
 * TV the sheet swaps its content in place and handles Back.
 */
// Covered by components/library/TVLibrarySheet.test.tsx.
export default function TVLibrarySheetModal() {
  const router = useRouter();
  const sheet = useAtomValue(tvLibrarySheetAtom);
  const { group } = useLocalSearchParams<{ group?: string }>();
  const isOnTop = useIsFocused();

  // However the sheet goes away, the page is told and the callbacks are let
  // go. A group on top of it is not the sheet going away.
  useEffect(
    () => () => {
      if (group) return;
      store.get(tvLibrarySheetAtom)?.onClose?.();
      store.set(tvLibrarySheetAtom, null);
    },
    [group],
  );

  const close = useCallback(() => router.back(), [router]);
  const openGroup = useCallback(
    (key: string) =>
      router.push({
        pathname: "/(auth)/tv-library-sheet-modal",
        params: { group: key },
      }),
    [router],
  );

  if (!sheet) return null;

  return (
    <TVLibrarySheet
      sheet={sheet}
      placement={tvLibrarySheetPlacement(Platform.OS)}
      onClose={close}
      group={group}
      onOpenGroup={Platform.OS === "ios" ? openGroup : undefined}
      isCovered={!isOnTop}
    />
  );
}
