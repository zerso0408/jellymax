import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { atom } from "jotai";

/** The titles the suggestion page goes through, and where a pick leads. */
export type TVSuggestionModalState = {
  titles: BaseItemDto[];
  fetchMore: () => Promise<BaseItemDto[]>;
  onOpen: (item: BaseItemDto) => void;
} | null;

export const tvSuggestionModalAtom = atom<TVSuggestionModalState>(null);
