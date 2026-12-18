import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { toast } from "sonner-native";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { SuggestionSheet } from "@/components/suggestion/SuggestionSheet";
import useRouter from "@/hooks/useAppRouter";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { tvSuggestionModalAtom } from "@/utils/atoms/tvSuggestionModal";
import { writeErrorLog } from "@/utils/log";
import { store } from "@/utils/store";

/**
 * "What to watch?": a random title of the list on screen, under its filters.
 * A sheet on the phone, a page of its own on the TV.
 */
export const useSuggestion = (
  fetchTitles: (() => Promise<BaseItemDto[]>) | undefined,
) => {
  const { t } = useTranslation();
  const router = useRouter();
  const { showModal, hideModal } = useGlobalModal();
  const [isLoading, setIsLoading] = useState(false);
  // The state lags a render behind, long enough for a second press.
  const loading = useRef(false);

  const suggest = useCallback(async () => {
    if (!fetchTitles || loading.current) return;
    loading.current = true;
    setIsLoading(true);
    try {
      const titles = await fetchTitles();
      if (titles.length === 0) {
        toast(t("library.no_results"));
        return;
      }
      const onOpen = (item: BaseItemDto) =>
        router.push(getItemNavigation(item, "(home)") as any);
      if (Platform.isTV) {
        store.set(tvSuggestionModalAtom, {
          titles,
          fetchMore: fetchTitles,
          onOpen,
        });
        router.push("/(auth)/tv-suggestion-modal");
        return;
      }
      showModal(
        <SuggestionSheet
          titles={titles}
          fetchMore={fetchTitles}
          onOpen={(item) => {
            hideModal();
            onOpen(item);
          }}
        />,
      );
    } catch (error) {
      writeErrorLog("A suggestion failed to load", error);
      toast.error(t("common.something_went_wrong"));
    } finally {
      loading.current = false;
      setIsLoading(false);
    }
  }, [fetchTitles, t, router, showModal, hideModal]);

  return { suggest: fetchTitles ? suggest : undefined, isLoading };
};
