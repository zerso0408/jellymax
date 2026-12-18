import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { TVSuggestion } from "@/components/suggestion/TVSuggestion";
import useRouter from "@/hooks/useAppRouter";
import { useTVBackPress } from "@/hooks/useTVBackPress";
import { tvSuggestionModalAtom } from "@/utils/atoms/tvSuggestionModal";
import { deferToMicrotask } from "@/utils/deferToMicrotask";
import { store } from "@/utils/store";

export default function TVSuggestionModal() {
  const router = useRouter();
  const state = useAtomValue(tvSuggestionModalAtom);

  // The title's page belongs to the tab below, and that tab drops a push as
  // long as this route stands over it: so it is opened once this one is gone.
  const picked = useRef<BaseItemDto | null>(null);
  useEffect(
    () => () => {
      const item = picked.current;
      const onOpen = store.get(tvSuggestionModalAtom)?.onOpen;
      store.set(tvSuggestionModalAtom, null);
      if (item && onOpen) deferToMicrotask(() => onOpen(item));
    },
    [],
  );

  const close = useCallback(() => router.back(), [router]);
  useTVBackPress(() => {
    close();
    return true;
  }, [close]);

  if (!state) return null;

  return (
    <TVSuggestion
      titles={state.titles}
      fetchMore={state.fetchMore}
      onOpen={(item) => {
        picked.current = item;
        close();
      }}
    />
  );
}
